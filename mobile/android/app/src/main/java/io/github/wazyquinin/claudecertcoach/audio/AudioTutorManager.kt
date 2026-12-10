package io.github.wazyquinin.claudecertcoach.audio

import android.content.Context
import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.Locale

class AudioTutorManager(
    context: Context,
    private val onLessonFinished: (String?) -> Unit = {},
    private val onToast: (String) -> Unit = {},
) : TextToSpeech.OnInitListener {

    private val appContext = context.applicationContext
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    private val _state = MutableStateFlow(AudioTutorUiState())
    val state: StateFlow<AudioTutorUiState> = _state.asStateFlow()

    private var tts: TextToSpeech? = TextToSpeech(appContext, this)
    private var localVoices: List<Voice> = emptyList()
    private var activeVoiceIdx: Int = 0
    private var generation: Long = 0L
    private var pendingSpeakOnReady: Boolean = false

    override fun onInit(status: Int) {
        scope.launch {
            val engine = tts ?: return@launch
            if (status != TextToSpeech.SUCCESS) {
                _state.update {
                    it.copy(
                        ready = false,
                        voiceLabel = "Unavailable",
                        error = "Device text-to-speech engine is not available.",
                    )
                }
                return@launch
            }

            engine.setLanguage(Locale.US)
            engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(utteranceId: String?) {}

                override fun onDone(utteranceId: String?) {
                    val expectedPrefix = "utt_${generation}_"
                    if (utteranceId == null || !utteranceId.startsWith(expectedPrefix)) return
                    scope.launch {
                        handleSegmentDone()
                    }
                }

                @Deprecated("Deprecated in Java")
                override fun onError(utteranceId: String?) {
                    scope.launch {
                        _state.update { it.copy(isPlaying = false, error = "Audio playback interrupted.") }
                    }
                }
            })

            val voices = runCatching {
                engine.voices.orEmpty()
                    .filter { v -> v.locale?.language.equals("en", ignoreCase = true) && !v.isNetworkConnectionRequired }
                    .sortedWith(
                        compareByDescending<Voice> { it.quality }
                            .thenByDescending { if (it.locale?.country.equals("US", true)) 1 else 0 }
                            .thenBy { it.name }
                    )
            }.getOrDefault(emptyList())

            localVoices = voices
            if (voices.isNotEmpty()) {
                activeVoiceIdx = 0
                runCatching { engine.voice = voices.first() }
            }

            val label = if (voices.isNotEmpty()) {
                formatVoiceLabel(voices.first(), 1, voices.size)
            } else {
                "Device default English"
            }

            _state.update {
                it.copy(
                    ready = true,
                    voiceLabel = label,
                    voiceCount = voices.size,
                    error = null,
                )
            }

            if (pendingSpeakOnReady && _state.value.active && _state.value.isPlaying) {
                pendingSpeakOnReady = false
                speakCurrent()
            }
        }
    }

    private fun formatVoiceLabel(voice: Voice, idxOneBased: Int, total: Int): String {
        val loc = voice.locale?.toLanguageTag() ?: "en"
        val q = when {
            voice.quality >= Voice.QUALITY_VERY_HIGH -> "Neural HD"
            voice.quality >= Voice.QUALITY_HIGH -> "High"
            else -> "Offline"
        }
        return if (total > 1) "$q · $loc ($idxOneBased/$total)" else "$q · $loc"
    }

    fun playSegments(
        title: String,
        lessonId: String?,
        isPlaylist: Boolean,
        segments: List<TutorSegment>,
        startIndex: Int = 0,
    ) {
        if (segments.isEmpty()) {
            onToast("Nothing to read aloud for this section.")
            return
        }
        generation++
        val safeIdx = startIndex.coerceIn(0, segments.lastIndex)
        _state.update {
            it.copy(
                active = true,
                isPlaying = true,
                title = title,
                lessonId = lessonId,
                isPlaylist = isPlaylist,
                segments = segments,
                currentIndex = safeIdx,
                error = null,
            )
        }
        if (_state.value.ready) {
            speakCurrent()
        } else {
            pendingSpeakOnReady = true
        }
    }

    fun togglePlayPause() {
        val cur = _state.value
        if (!cur.active || cur.segments.isEmpty()) return
        if (cur.isPlaying) {
            generation++
            tts?.stop()
            _state.update { it.copy(isPlaying = false) }
        } else {
            _state.update { it.copy(isPlaying = true, error = null) }
            if (cur.ready) speakCurrent() else pendingSpeakOnReady = true
        }
    }

    fun seekRelative(delta: Int) {
        val cur = _state.value
        if (!cur.active || cur.segments.isEmpty()) return
        val next = (cur.currentIndex + delta).coerceIn(0, cur.segments.lastIndex)
        seekTo(next)
    }

    fun seekTo(index: Int) {
        val cur = _state.value
        if (!cur.active || cur.segments.isEmpty()) return
        val clamped = index.coerceIn(0, cur.segments.lastIndex)
        generation++
        tts?.stop()
        _state.update { it.copy(currentIndex = clamped, isPlaying = true, error = null) }
        if (cur.ready) speakCurrent() else pendingSpeakOnReady = true
    }

    fun cycleSpeed() {
        val speeds = listOf(0.85f, 1.0f, 1.2f, 1.5f, 1.75f)
        val cur = _state.value
        val curIdx = speeds.indexOfFirst { kotlin.math.abs(it - cur.speed) < 0.05f }.coerceAtLeast(0)
        val nextSpeed = speeds[(curIdx + 1) % speeds.size]
        _state.update { it.copy(speed = nextSpeed) }
        if (cur.active && cur.isPlaying && cur.ready) {
            speakCurrent()
        }
    }

    fun toggleAutoNext() {
        _state.update { it.copy(autoNextLesson = !it.autoNextLesson) }
    }

    fun cycleVoice() {
        val engine = tts ?: return
        if (localVoices.size <= 1) {
            onToast("Only one offline English voice is installed on this device.")
            return
        }
        activeVoiceIdx = (activeVoiceIdx + 1) % localVoices.size
        val nextVoice = localVoices[activeVoiceIdx]
        runCatching { engine.voice = nextVoice }
        val label = formatVoiceLabel(nextVoice, activeVoiceIdx + 1, localVoices.size)
        _state.update { it.copy(voiceLabel = label) }
        if (_state.value.active && _state.value.isPlaying) {
            speakCurrent()
        }
    }

    fun stop() {
        generation++
        pendingSpeakOnReady = false
        tts?.stop()
        _state.update {
            it.copy(
                active = false,
                isPlaying = false,
                segments = emptyList(),
                currentIndex = 0,
            )
        }
    }

    private fun handleSegmentDone() {
        val cur = _state.value
        if (!cur.active || !cur.isPlaying) return
        val nextIdx = cur.currentIndex + 1
        if (nextIdx < cur.segments.size) {
            _state.update { it.copy(currentIndex = nextIdx) }
            speakCurrent()
        } else if (cur.autoNextLesson && !cur.isPlaylist && cur.lessonId != null) {
            onLessonFinished(cur.lessonId)
        } else {
            _state.update { it.copy(isPlaying = false, currentIndex = 0) }
        }
    }

    private fun speakCurrent() {
        val engine = tts ?: return
        val cur = _state.value
        val seg = cur.currentSegment ?: return
        engine.setSpeechRate(cur.speed)
        generation++
        val uttId = "utt_${generation}_${cur.currentIndex}"
        val params = Bundle()
        val res = engine.speak(seg.text, TextToSpeech.QUEUE_FLUSH, params, uttId)
        if (res == TextToSpeech.ERROR) {
            _state.update { it.copy(isPlaying = false, error = "Install an offline English voice in Android TTS settings.") }
        }
    }

    fun shutdown() {
        generation++
        runCatching {
            tts?.stop()
            tts?.shutdown()
        }
        tts = null
        scope.cancel()
    }
}
