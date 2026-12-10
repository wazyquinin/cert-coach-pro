package io.github.wazyquinin.claudecertcoach.sync

import io.github.wazyquinin.claudecertcoach.data.StudyRepository
import io.github.wazyquinin.claudecertcoach.domain.ExamEngine
import io.github.wazyquinin.claudecertcoach.model.SyncMeta
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.time.Instant

@Serializable
data class DeviceFlowCode(
    val deviceCode: String,
    val userCode: String,
    val verificationUri: String,
    val intervalSec: Int = 5,
    val expiresInSec: Int = 900,
)

data class SyncOutcome(
    val meta: SyncMeta,
    val message: String,
)

class GitHubSyncManager(private val repo: StudyRepository) {

    companion object {
        const val CLIENT_ID = "Ov23liAvi7Qt5S8Iqlp3"
        const val SYNC_FILE = "claude-cert-coach-sync.json"
        private const val GH_API = "https://api.github.com"
        private val ALLOWED_HOSTS = setOf("github.com", "api.github.com", "gist.githubusercontent.com")

        fun canonical(el: JsonElement?): String {
            if (el == null || el is JsonNull) return "null"
            return when (el) {
                is JsonPrimitive -> el.toString()
                is JsonArray -> el.joinToString(prefix = "[", postfix = "]", separator = ",") { canonical(it) }
                is JsonObject -> el.entries
                    .sortedBy { it.key }
                    .joinToString(prefix = "{", postfix = "}", separator = ",") { (k, v) ->
                        "${JsonPrimitive(k)}:${canonical(v)}"
                    }
            }
        }

        private fun same(a: JsonElement?, b: JsonElement?): Boolean = canonical(a) == canonical(b)

        private fun stampOf(el: JsonElement?): Long {
            val obj = el as? JsonObject ?: return 0L
            val raw = listOf("updatedAt", "date", "createdAt")
                .firstNotNullOfOrNull { k -> (obj[k] as? JsonPrimitive)?.content }
                ?: return 0L
            return runCatching { Instant.parse(raw).toEpochMilli() }.getOrDefault(0L)
        }

        /**
         * Generic 3-way merge matching `src/renderer/sync.js` `merge3`.
         */
        fun merge3(b: JsonElement?, l: JsonElement?, r: JsonElement?): JsonElement? {
            if (same(l, r)) return l
            if (same(l, b)) return r
            if (same(r, b)) return l

            if (l is JsonArray && r is JsonArray &&
                l.all { it is JsonPrimitive } && r.all { it is JsonPrimitive }
            ) {
                val baseSet = (b as? JsonArray)?.map { it.toString() }?.toSet() ?: emptySet()
                val lSet = l.map { it.toString() }.toSet()
                val rSet = r.map { it.toString() }.toSet()
                val combined = LinkedHashMap<String, JsonElement>()
                for (item in l + r) {
                    val key = item.toString()
                    val deletedRemotelyOrLocally = key in baseSet && (key !in lSet || key !in rSet)
                    if (!deletedRemotelyOrLocally && !combined.containsKey(key)) {
                        combined[key] = item
                    }
                }
                return JsonArray(combined.values.toList())
            }

            if (l is JsonObject && r is JsonObject) {
                val bObj = b as? JsonObject ?: JsonObject(emptyMap())
                val out = linkedMapOf<String, JsonElement>()
                for (k in (l.keys + r.keys)) {
                    val v = merge3(bObj[k], l[k], r[k])
                    if (v != null && v !is JsonNull) out[k] = v
                }
                return JsonObject(out)
            }

            return l ?: r
        }

        private fun pickRecord(b: JsonElement?, l: JsonElement?, r: JsonElement?): JsonElement? {
            if (same(l, r)) return l
            if (same(l, b)) return r
            if (same(r, b)) return l
            if (l == null) return r
            if (r == null) return l
            return if (stampOf(r) > stampOf(l)) r else l
        }

        private fun keyForRecord(fileName: String, el: JsonElement): String {
            val obj = el as? JsonObject ?: return canonical(el)
            fun str(k: String) = (obj[k] as? JsonPrimitive)?.content ?: ""
            return when (fileName) {
                "history.json" -> "${str("exam")}|${str("date")}|${str("kind")}|${str("title")}"
                else -> str("id").ifBlank { canonical(el) }
            }
        }

        private fun mergeList(
            fileName: String,
            b: JsonElement?,
            l: JsonElement?,
            r: JsonElement?,
        ): JsonArray {
            fun toMap(el: JsonElement?): LinkedHashMap<String, JsonElement> {
                val arr = el as? JsonArray ?: return linkedMapOf()
                val m = linkedMapOf<String, JsonElement>()
                for (item in arr) m[keyForRecord(fileName, item)] = item
                return m
            }
            val bMap = toMap(b)
            val lMap = toMap(l)
            val rMap = toMap(r)
            val out = mutableListOf<JsonElement>()
            for (k in (lMap.keys + rMap.keys)) {
                val picked = pickRecord(bMap[k], lMap[k], rMap[k])
                if (picked != null && picked !is JsonNull) out.add(picked)
            }
            return when (fileName) {
                "history.json" -> JsonArray(out.sortedByDescending { stampOf(it) }.take(500))
                "questions.json" -> JsonArray(out.sortedBy { stampOf(it) }.takeLast(3000))
                else -> JsonArray(out)
            }
        }

        fun mergeFiles(
            base: Map<String, JsonElement>,
            local: Map<String, JsonElement>,
            remote: Map<String, JsonElement>,
        ): Map<String, JsonElement> {
            val out = linkedMapOf<String, JsonElement>()
            for (name in (local.keys + remote.keys)) {
                out[name] = mergeList(name, base[name], local[name], remote[name])
            }
            return out
        }

        fun mergeStore(
            base: Map<String, JsonElement>,
            local: Map<String, JsonElement>,
            remote: Map<String, JsonElement>,
        ): Map<String, JsonElement> {
            val merged = merge3(JsonObject(base), JsonObject(local), JsonObject(remote)) as? JsonObject
            return merged?.toMap() ?: emptyMap()
        }
    }

    private val json = ExamEngine.json

    private data class HttpReply(val status: Int, val body: String)

    private fun httpRequest(
        method: String,
        urlString: String,
        body: String? = null,
        token: String? = null,
    ): HttpReply {
        val url = URL(urlString)
        require(url.protocol == "https" && url.host in ALLOWED_HOSTS) { "Blocked host: ${url.host}" }
        val conn = (url.openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 15_000
            readTimeout = 20_000
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", "ClaudeCertCoachPro-Android")
            if (!token.isNullOrBlank()) {
                setRequestProperty("Authorization", "Bearer $token")
            }
            if (body != null) {
                setRequestProperty("Content-Type", "application/json")
                doOutput = true
                outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
            }
        }
        return try {
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
            HttpReply(code, text)
        } finally {
            conn.disconnect()
        }
    }

    suspend fun startDeviceFlow(): DeviceFlowCode = withContext(Dispatchers.IO) {
        val payload = buildJsonObject {
            put("client_id", CLIENT_ID)
            put("scope", "gist")
        }.toString()
        val res = httpRequest("POST", "https://github.com/login/device/code", payload)
        if (res.status != 200) throw IOException("GitHub did not start device sign-in (HTTP ${res.status}).")
        val obj = json.parseToJsonElement(res.body).jsonObject
        val deviceCode = obj["device_code"]?.jsonPrimitive?.content
            ?: throw IOException("Missing device code from GitHub.")
        DeviceFlowCode(
            deviceCode = deviceCode,
            userCode = obj["user_code"]?.jsonPrimitive?.content ?: "",
            verificationUri = obj["verification_uri"]?.jsonPrimitive?.content ?: "https://github.com/login/device",
            intervalSec = obj["interval"]?.jsonPrimitive?.content?.toIntOrNull() ?: 5,
            expiresInSec = obj["expires_in"]?.jsonPrimitive?.content?.toIntOrNull() ?: 900,
        )
    }

    suspend fun awaitDeviceToken(flow: DeviceFlowCode, isCancelled: () -> Boolean): SyncMeta =
        withContext(Dispatchers.IO) {
            var waitMs = (flow.intervalSec.coerceAtLeast(5)) * 1000L
            val deadline = System.currentTimeMillis() + flow.expiresInSec * 1000L

            while (!isCancelled() && System.currentTimeMillis() < deadline) {
                delay(waitMs)
                if (isCancelled()) break
                val reqBody = buildJsonObject {
                    put("client_id", CLIENT_ID)
                    put("device_code", flow.deviceCode)
                    put("grant_type", "urn:ietf:params:oauth:grant-type:device_code")
                }.toString()
                val res = httpRequest("POST", "https://github.com/login/oauth/access_token", reqBody)
                val obj = runCatching { json.parseToJsonElement(res.body).jsonObject }.getOrNull() ?: continue
                val accessToken = obj["access_token"]?.jsonPrimitive?.content
                if (!accessToken.isNullOrBlank()) {
                    val userReply = httpRequest("GET", "$GH_API/user", token = accessToken)
                    val login = runCatching {
                        json.parseToJsonElement(userReply.body).jsonObject["login"]?.jsonPrimitive?.content
                    }.getOrNull() ?: ""
                    val updated = repo.getSyncMeta().copy(token = accessToken, login = login)
                    repo.saveSyncMeta(updated)
                    return@withContext updated
                }
                when (obj["error"]?.jsonPrimitive?.content) {
                    "slow_down" -> waitMs += 5000L
                    "authorization_pending", null -> Unit
                    "access_denied" -> throw IOException("Sign-in was cancelled on GitHub.")
                    else -> throw IOException("Device code expired. Please try again.")
                }
            }
            throw IOException("Sign-in cancelled or timed out.")
        }

    private fun findSyncGist(token: String): String? {
        for (page in 1..5) {
            val res = httpRequest("GET", "$GH_API/gists?per_page=100&page=$page", token = token)
            if (res.status == 401) throw IOException("GitHub access was revoked. Disconnect and connect again.")
            if (res.status != 200) throw IOException("GitHub API error ${res.status}.")
            val arr = json.parseToJsonElement(res.body).jsonArray
            for (el in arr) {
                val files = el.jsonObject["files"] as? JsonObject ?: continue
                if (files.containsKey(SYNC_FILE)) return el.jsonObject["id"]?.jsonPrimitive?.content
            }
            if (arr.size < 100) return null
        }
        return null
    }

    private data class RemoteSnapshot(
        val files: Map<String, JsonElement>,
        val store: Map<String, JsonElement>,
    )

    private fun readRemoteGist(gistId: String, token: String): RemoteSnapshot? {
        val res = httpRequest("GET", "$GH_API/gists/$gistId", token = token)
        if (res.status == 401) throw IOException("GitHub access was revoked. Disconnect and connect again.")
        if (res.status == 404) return null
        if (res.status != 200) throw IOException("GitHub error ${res.status} while reading gist.")
        val files = res.jsonObjectOrNull()?.get("files") as? JsonObject ?: return null
        val fileObj = files[SYNC_FILE] as? JsonObject ?: return null
        val truncated = fileObj["truncated"]?.jsonPrimitive?.content == "true"
        val rawContent = if (truncated) {
            val rawUrl = fileObj["raw_url"]?.jsonPrimitive?.content ?: return null
            httpRequest("GET", rawUrl).body
        } else {
            fileObj["content"]?.jsonPrimitive?.content ?: return null
        }
        val root = json.parseToJsonElement(rawContent).jsonObject
        val rFiles = (root["files"] as? JsonObject)?.toMap() ?: emptyMap()
        val rStore = (root["store"] as? JsonObject)?.toMap() ?: emptyMap()
        return RemoteSnapshot(rFiles, rStore)
    }

    private fun HttpReply.jsonObjectOrNull(): JsonObject? =
        runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()

    private fun writeRemoteGist(
        gistId: String?,
        token: String,
        files: Map<String, JsonElement>,
        store: Map<String, JsonElement>,
    ): String {
        val contentObj = buildJsonObject {
            put("format", "claude-cert-coach-sync")
            put("v", 1)
            put("updatedAt", Instant.now().toString())
            put("files", JsonObject(files))
            put("store", JsonObject(store))
        }
        val payload = buildJsonObject {
            if (gistId == null) {
                put("description", "Claude Cert Coach sync (do not edit)")
                put("public", false)
            }
            put(
                "files",
                buildJsonObject {
                    put(SYNC_FILE, buildJsonObject { put("content", json.encodeToString(contentObj)) })
                }
            )
        }.toString()

        val res = if (gistId != null) {
            httpRequest("PATCH", "$GH_API/gists/$gistId", payload, token)
        } else {
            httpRequest("POST", "$GH_API/gists", payload, token)
        }
        if (res.status == 401) throw IOException("GitHub access was revoked. Disconnect and connect again.")
        if (res.status != 200 && res.status != 201) throw IOException("GitHub error ${res.status} while saving gist.")
        return json.parseToJsonElement(res.body).jsonObject["id"]?.jsonPrimitive?.content
            ?: gistId
            ?: throw IOException("Missing gist id from GitHub.")
    }

    suspend fun syncNow(): SyncOutcome = withContext(Dispatchers.IO) {
        val meta = repo.getSyncMeta()
        if (meta.token.isBlank()) throw IOException("Not connected to GitHub.")

        var gistId: String? = meta.gistId.ifBlank { findSyncGist(meta.token) }
        var remote: RemoteSnapshot? = null
        if (gistId != null) {
            remote = readRemoteGist(gistId, meta.token)
            if (remote == null) gistId = null
        }

        val localFiles = repo.readSyncFilesJson()
        val localStore = repo.readStoreMap()

        val mergedFiles: Map<String, JsonElement>
        val mergedStore: Map<String, JsonElement>
        if (remote != null) {
            mergedFiles = mergeFiles(meta.baseFiles, localFiles, remote.files)
            mergedStore = mergeStore(meta.baseStore, localStore, remote.store)
        } else {
            mergedFiles = localFiles
            mergedStore = localStore
        }

        val changedLocal = canonical(JsonObject(mergedFiles)) != canonical(JsonObject(localFiles)) ||
            canonical(JsonObject(mergedStore)) != canonical(JsonObject(localStore))
        if (changedLocal) {
            repo.applySyncFilesJson(mergedFiles)
            repo.writeStoreMap(mergedStore)
        }

        val changedRemote = remote == null ||
            canonical(JsonObject(mergedFiles)) != canonical(JsonObject(remote.files)) ||
            canonical(JsonObject(mergedStore)) != canonical(JsonObject(remote.store))

        val finalGistId = if (changedRemote) {
            writeRemoteGist(gistId, meta.token, mergedFiles, mergedStore)
        } else {
            gistId!!
        }

        val nextMeta = meta.copy(
            gistId = finalGistId,
            lastSync = Instant.now().toString(),
            baseFiles = mergedFiles,
            baseStore = mergedStore,
        )
        repo.saveSyncMeta(nextMeta)
        SyncOutcome(
            meta = nextMeta,
            message = if (changedLocal) "Synced & pulled updates from GitHub Gist." else "Synced cleanly with GitHub Gist.",
        )
    }

    suspend fun resetCloudAndLocal(): SyncOutcome = withContext(Dispatchers.IO) {
        val meta = repo.getSyncMeta()
        if (meta.token.isBlank()) throw IOException("Not connected to GitHub.")

        val gistId = meta.gistId.ifBlank { findSyncGist(meta.token) }
        repo.wipeAllSyncedData()
        val emptyFiles = mapOf(
            "history.json" to JsonArray(emptyList()),
            "questions.json" to JsonArray(emptyList()),
            "question-bank.json" to JsonArray(emptyList()),
        )
        val cleanStore = repo.readStoreMap()
        val finalGistId = writeRemoteGist(gistId, meta.token, emptyFiles, cleanStore)
        val nextMeta = meta.copy(
            gistId = finalGistId,
            lastSync = Instant.now().toString(),
            baseFiles = emptyFiles,
            baseStore = cleanStore,
        )
        repo.saveSyncMeta(nextMeta)
        SyncOutcome(
            meta = nextMeta,
            message = "Cloud sync gist and local progress reset cleanly.",
        )
    }
}
