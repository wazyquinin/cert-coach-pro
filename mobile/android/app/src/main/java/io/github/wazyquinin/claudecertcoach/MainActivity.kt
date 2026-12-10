package io.github.wazyquinin.claudecertcoach

import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import io.github.wazyquinin.claudecertcoach.model.PracticeMode
import io.github.wazyquinin.claudecertcoach.model.SearchHitKind
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierBottomBar
import io.github.wazyquinin.claudecertcoach.ui.components.AtelierTopBar
import io.github.wazyquinin.claudecertcoach.ui.components.AudioTutorMiniBar
import io.github.wazyquinin.claudecertcoach.ui.components.ExamSwitcherSheet
import io.github.wazyquinin.claudecertcoach.ui.components.GlobalSearchSheet
import io.github.wazyquinin.claudecertcoach.ui.components.MainTab
import io.github.wazyquinin.claudecertcoach.ui.components.TypographySheet
import io.github.wazyquinin.claudecertcoach.ui.screens.BankScreen
import io.github.wazyquinin.claudecertcoach.ui.screens.ExamSimScreen
import io.github.wazyquinin.claudecertcoach.ui.screens.HomeScreen
import io.github.wazyquinin.claudecertcoach.ui.screens.LearnScreen
import io.github.wazyquinin.claudecertcoach.ui.screens.PracticeSessionScreen
import io.github.wazyquinin.claudecertcoach.ui.screens.ProgressScreen
import io.github.wazyquinin.claudecertcoach.ui.screens.SettingsScreen
import io.github.wazyquinin.claudecertcoach.ui.screens.TrainScreen
import io.github.wazyquinin.claudecertcoach.ui.theme.AtelierTheme
import io.github.wazyquinin.claudecertcoach.ui.theme.LocalAtelier
import io.github.wazyquinin.claudecertcoach.viewmodel.CoachViewModel
import io.github.wazyquinin.claudecertcoach.viewmodel.LearnSubView
import java.time.LocalDate

class MainActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        setContent {
            val vm: CoachViewModel = viewModel()
            val state by vm.ui.collectAsStateWithLifecycle()

            var showExamSwitcher by remember { mutableStateOf(false) }
            var showTypography by remember { mutableStateOf(false) }
            var showSearch by remember { mutableStateOf(false) }
            val snackbarHostState = remember { SnackbarHostState() }

            LaunchedEffect(state.toastMessage) {
                val msg = state.toastMessage ?: return@LaunchedEffect
                snackbarHostState.showSnackbar(msg)
                vm.clearToast()
            }

            // SAF launchers for Bank & Study Backup import/export
            val importBankLauncher = rememberLauncherForActivityResult(
                ActivityResultContracts.OpenDocument()
            ) { uri: Uri? ->
                if (uri != null) {
                    val text = readUriText(uri)
                    if (text != null) vm.importBankFromJson(text)
                    else vm.showToast("Could not read selected file.")
                }
            }

            val exportBankLauncher = rememberLauncherForActivityResult(
                ActivityResultContracts.CreateDocument("application/json")
            ) { uri: Uri? ->
                if (uri != null) {
                    val ok = writeUriText(uri, vm.exportActiveBankJson())
                    vm.showToast(if (ok) "Question bank exported." else "Failed to write file.")
                }
            }

            val exportBackupLauncher = rememberLauncherForActivityResult(
                ActivityResultContracts.CreateDocument("application/json")
            ) { uri: Uri? ->
                if (uri != null) {
                    val ok = writeUriText(uri, vm.exportBackupJson())
                    vm.showToast(if (ok) "Study backup saved." else "Failed to write backup.")
                }
            }

            val importBackupLauncher = rememberLauncherForActivityResult(
                ActivityResultContracts.OpenDocument()
            ) { uri: Uri? ->
                if (uri != null) {
                    val text = readUriText(uri)
                    if (text != null) vm.importBackupJson(text)
                    else vm.showToast("Could not read backup file.")
                }
            }

            AtelierTheme(
                themeMode = state.settings.theme,
                uiScale = state.settings.uiScale,
                fontSerif = state.settings.fontSerif,
            ) {
                val a = LocalAtelier.current

                // Hierarchical native back-gesture handling
                BackHandler(
                    enabled = state.activeExamSim != null ||
                        state.practiceSession != null ||
                        (state.currentTab == MainTab.LEARN && state.learnView != LearnSubView.OVERVIEW) ||
                        state.currentTab != MainTab.HOME,
                ) {
                    when {
                        state.activeExamSim != null -> vm.exitExamSimulation()
                        state.practiceSession != null -> vm.closePractice()
                        state.currentTab == MainTab.LEARN && state.learnView != LearnSubView.OVERVIEW ->
                            vm.openLearnView(LearnSubView.OVERVIEW)
                        state.currentTab != MainTab.HOME -> vm.selectTab(MainTab.HOME)
                    }
                }

                when {
                    state.activeExamSim != null -> {
                        ExamSimScreen(state = state, vm = vm)
                    }
                    state.practiceSession != null -> {
                        PracticeSessionScreen(state = state, vm = vm)
                    }
                    else -> {
                        Scaffold(
                            containerColor = a.bg,
                            snackbarHost = { SnackbarHost(snackbarHostState) },
                            topBar = {
                                AtelierTopBar(
                                    activeExam = state.activeExam,
                                    settings = state.settings,
                                    onOpenSearch = { showSearch = true },
                                    onOpenExamSwitcher = { showExamSwitcher = true },
                                    onOpenTypography = { showTypography = true },
                                    onToggleTheme = { vm.toggleTheme() },
                                )
                            },
                            bottomBar = {
                                Column {
                                    AudioTutorMiniBar(
                                        audio = state.audioState,
                                        onTogglePlay = { vm.audioTogglePlay() },
                                        onPrev = { vm.audioPrev() },
                                        onNext = { vm.audioNext() },
                                        onCycleSpeed = { vm.audioCycleSpeed() },
                                        onToggleAutoNext = { vm.audioToggleAutoNext() },
                                        onCycleVoice = { vm.audioCycleVoice() },
                                        onStop = { vm.audioStop() },
                                    )
                                    AtelierBottomBar(
                                        currentTab = state.currentTab,
                                        onSelectTab = { vm.selectTab(it) },
                                    )
                                }
                            },
                        ) { innerPadding ->
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .padding(innerPadding),
                            ) {
                                when (state.currentTab) {
                                    MainTab.HOME -> HomeScreen(
                                        state = state,
                                        onContinueLesson = { id -> vm.openLesson(id) },
                                        onOpenLearnSubView = { v -> vm.openLearnView(v) },
                                        onStartQuickDrill = { vm.startPractice(PracticeMode.QUICK) },
                                        onStartRuleDrill = { vm.startRuleDrill() },
                                        onStartFullExam = { vm.startNewExamSimulation() },
                                        onResumeExam = { vm.resumeExamSimulation() },
                                        onDiscardExam = { vm.discardSavedExamSimulation() },
                                        onSetExamDate = { vm.setExamDate(it) },
                                        onPracticeTask = { tid -> vm.startPractice(PracticeMode.DOMAIN, taskOnly = tid) },
                                    )
                                    MainTab.LEARN -> LearnScreen(state = state, vm = vm)
                                    MainTab.TRAIN -> TrainScreen(
                                        state = state,
                                        onStartPractice = { mode, src, lvl, dom ->
                                            vm.startPractice(mode, source = src, level = lvl, domainFilter = dom)
                                        },
                                        onStartFullExam = { vm.startNewExamSimulation() },
                                        onResumeExam = { vm.resumeExamSimulation() },
                                    )
                                    MainTab.BANK -> BankScreen(
                                        state = state,
                                        vm = vm,
                                        onImportBank = {
                                            importBankLauncher.launch(arrayOf("application/json", "*/*"))
                                        },
                                        onExportBank = {
                                            exportBankLauncher.launch(
                                                "${state.activeExam.id.lowercase()}-question-bank-${LocalDate.now()}.json"
                                            )
                                        },
                                    )
                                    MainTab.PROGRESS -> ProgressScreen(state = state, vm = vm)
                                    MainTab.SETTINGS -> SettingsScreen(
                                        state = state,
                                        vm = vm,
                                        onExportBackup = {
                                            exportBackupLauncher.launch("cert-coach-pro-backup-${LocalDate.now()}.json")
                                        },
                                        onImportBackup = {
                                            importBackupLauncher.launch(arrayOf("application/json", "*/*"))
                                        },
                                    )
                                }
                            }
                        }

                        if (showExamSwitcher) {
                            ExamSwitcherSheet(
                                exams = state.exams,
                                activeExamId = state.activeExam.id,
                                lessonCounts = state.lessonCounts,
                                onSelectExam = { vm.switchExam(it) },
                                onDismiss = { showExamSwitcher = false },
                            )
                        }

                        if (showTypography) {
                            TypographySheet(
                                settings = state.settings,
                                onUpdateScale = { vm.updateUiScale(it) },
                                onSetSerif = { vm.setFontSerif(it) },
                                onDismiss = { showTypography = false },
                            )
                        }

                        if (showSearch) {
                            GlobalSearchSheet(
                                examId = state.activeExam.id,
                                query = state.searchQuery,
                                hits = state.searchHits,
                                onQueryChange = { vm.updateSearchQuery(it) },
                                onSelectHit = { hit ->
                                    when (hit.kind) {
                                        SearchHitKind.LESSON, SearchHitKind.GLOSSARY -> {
                                            if (hit.lessonId != null) vm.openLesson(hit.lessonId, hit.stepIndex)
                                            else vm.openLearnView(LearnSubView.GLOSSARY)
                                        }
                                        SearchHitKind.HANDS_ON -> vm.openLearnView(LearnSubView.HANDS_ON)
                                        SearchHitKind.QUESTION -> {
                                            if (hit.questionId != null) {
                                                vm.startPractice(PracticeMode.QUICK, customIds = listOf(hit.questionId))
                                            }
                                        }
                                    }
                                },
                                onDismiss = { showSearch = false },
                            )
                        }
                    }
                }
            }
        }
    }

    private fun readUriText(uri: Uri): String? = runCatching {
        contentResolver.openInputStream(uri)?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }
    }.getOrNull()

    private fun writeUriText(uri: Uri, content: String): Boolean = runCatching {
        contentResolver.openOutputStream(uri)?.bufferedWriter(Charsets.UTF_8)?.use {
            it.write(content)
        } != null
    }.getOrDefault(false)
}
