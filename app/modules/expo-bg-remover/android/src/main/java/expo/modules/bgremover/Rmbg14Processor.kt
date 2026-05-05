package expo.modules.bgremover

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import ai.onnxruntime.providers.NNAPIFlags
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.net.Uri
import android.os.PowerManager
import androidx.core.graphics.createBitmap
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.nio.FloatBuffer
import java.util.EnumSet
import java.util.UUID
import kotlin.math.roundToInt
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

/**
 * RMBG 1.4 wrapper.
 *
 *   - The .ort model is fetched once on first use and cached under
 *     filesDir/ai_models. We follow image-test-app's huggingface URL
 *     for now; a Phosom-hosted CDN copy can replace MODEL_URL later
 *     without touching callers.
 *   - The OrtSession is held in a singleton field so back-to-back
 *     inferences reuse it instead of paying session-creation cost.
 *     Callers that wrap a screen lifecycle should call close() on
 *     teardown.
 *   - NNAPI is enabled when available; failures fall back to CPU.
 *   - Compositing uses Canvas + PorterDuff(DST_IN) so we don't
 *     allocate two extra IntArrays for the source RGB / mask alpha.
 */
class Rmbg14Processor(private val context: Context) {

  sealed interface State {
    data object CheckingModel : State
    data class Downloading(val percent: Int, val downloadedBytes: Long, val totalBytes: Long?) : State
    data object ModelReady : State
    data object RunningInference : State
    data object Compositing : State
  }

  private val environment: OrtEnvironment by lazy { OrtEnvironment.getEnvironment() }

  @Volatile
  private var session: OrtSession? = null

  /**
   * Drop the cached session. Safe to call from any thread; the next
   * removeBackground call will rebuild it.
   */
  @Synchronized
  fun close() {
    session?.close()
    session = null
  }

  /**
   * Run RMBG 1.4 over the bitmap loaded from `sourceUri`. The result
   * is a new ARGB_8888 bitmap with foreground pixels carrying the
   * source's RGB and the model's mask in alpha.
   */
  suspend fun removeBackground(
    sourceUri: Uri,
    onState: suspend (State) -> Unit
  ): Result<Bitmap> = runCatching {
    onState(State.CheckingModel)
    val modelFile = withContext(Dispatchers.IO) {
      ensureModelDownloaded(onState)
    }

    val sessionRef = withContext(Dispatchers.Default) { ensureSession(modelFile) }

    onState(State.RunningInference)
    val source = withContext(Dispatchers.IO) { decodeBitmap(sourceUri) }

    withContext(Dispatchers.Default) {
      runModel(source, sessionRef, onState)
    }
  }

  // -- Model download ------------------------------------------------------

  /**
   * Resilient downloader with three layers of resilience:
   *
   *   1. Partial wake lock: held only while the read loop is active.
   *      Without it the IO thread can sleep when the screen turns off,
   *      which trips the read timeout mid-stream. The lock is partial
   *      (CPU only, screen stays off) and bounded by a hard timeout so
   *      it cannot leak past the download even if a coroutine is killed.
   *
   *   2. Range-based resume: a partial download is preserved in
   *      `<MODEL>.tmp` and continued with `Range: bytes=N-` on retry.
   *      Servers that ignore Range respond 200 with the full body; we
   *      reset the temp file in that case. Anything else (206) appends.
   *
   *   3. Bounded retry with backoff: transient drops (TLS reset, DNS
   *      hiccup) are retried up to MAX_DOWNLOAD_ATTEMPTS times with a
   *      short linear backoff so the user sees progress resume on
   *      its own instead of having to tap "한 번 더" themselves.
   *
   * Progress events are throttled — callers downstream go over the JS
   * bridge, and emitting per-buffer (~thousands per second) was both
   * wasteful and visibly laggy in the modal.
   */
  private suspend fun ensureModelDownloaded(onState: suspend (State) -> Unit): File {
    val modelFile = File(modelDirectory, MODEL_NAME)
    if (modelFile.exists() && modelFile.length() > 0L) {
      onState(State.ModelReady)
      return modelFile
    }

    val tempFile = File(modelDirectory, "$MODEL_NAME.tmp")
    var lastError: Throwable? = null
    repeat(MAX_DOWNLOAD_ATTEMPTS) { attemptIdx ->
      try {
        downloadModelOnce(tempFile, onState)
        if (modelFile.exists()) modelFile.delete()
        if (!tempFile.renameTo(modelFile)) {
          error("Could not store the RMBG model file.")
        }
        onState(State.ModelReady)
        return modelFile
      } catch (e: Throwable) {
        lastError = e
        if (attemptIdx < MAX_DOWNLOAD_ATTEMPTS - 1) {
          // Linear backoff so a brief network blip doesn't burn all
          // attempts in a tight loop; longer than typical TCP retry but
          // short enough that a user watching the modal still feels
          // progress is happening.
          delay(1_000L * (attemptIdx + 1))
        }
      }
    }
    throw lastError ?: IllegalStateException("RMBG model download failed.")
  }

  private suspend fun downloadModelOnce(tempFile: File, onState: suspend (State) -> Unit) {
    val resumeFrom = if (tempFile.exists()) tempFile.length() else 0L
    val connection = (URL(MODEL_URL).openConnection() as HttpURLConnection).apply {
      connectTimeout = CONNECT_TIMEOUT_MS
      readTimeout = READ_TIMEOUT_MS
      requestMethod = "GET"
      // Ask for everything past the bytes we already have. A 206 means
      // the server honoured the request; a 200 means it ignored Range
      // and is sending the whole body (handled below).
      if (resumeFrom > 0L) {
        setRequestProperty("Range", "bytes=$resumeFrom-")
      }
    }
    val wakeLock = acquireDownloadWakeLock()
    try {
      connection.connect()
      val code = connection.responseCode
      if (code !in 200..299) {
        error("RMBG model download failed: HTTP $code")
      }
      val isPartial = code == 206
      // Server ignored our Range header — start over so we don't append
      // the full body onto the existing partial bytes.
      if (resumeFrom > 0L && !isPartial && tempFile.exists()) {
        tempFile.delete()
      }
      val initialDownloaded = if (isPartial) resumeFrom else 0L
      val contentLen = connection.contentLengthLong.takeIf { it > 0L }
      val totalBytes: Long? = when {
        contentLen == null -> null
        // Partial Content's contentLength is the remainder; add the
        // already-on-disk prefix to surface the true total.
        isPartial -> resumeFrom + contentLen
        else -> contentLen
      }

      onState(
        State.Downloading(
          percent = computePercent(initialDownloaded, totalBytes),
          downloadedBytes = initialDownloaded,
          totalBytes = totalBytes,
        ),
      )

      connection.inputStream.use { input ->
        FileOutputStream(tempFile, isPartial).use { output ->
          val buffer = ByteArray(DEFAULT_BUFFER_SIZE)
          var downloaded = initialDownloaded
          var lastEmittedPercent = computePercent(downloaded, totalBytes)
          var lastEmittedAt = System.currentTimeMillis()
          while (true) {
            val read = input.read(buffer)
            if (read < 0) break
            output.write(buffer, 0, read)
            downloaded += read
            val now = System.currentTimeMillis()
            val pct = computePercent(downloaded, totalBytes)
            // Emit when the integer percent changes OR when 250ms has
            // elapsed since the last event. The second condition keeps
            // the UI alive when the total is unknown (pct stays -1).
            if (pct != lastEmittedPercent || now - lastEmittedAt >= PROGRESS_EMIT_INTERVAL_MS) {
              onState(State.Downloading(pct, downloaded, totalBytes))
              lastEmittedPercent = pct
              lastEmittedAt = now
            }
          }
        }
      }
    } finally {
      connection.disconnect()
      releaseSafely(wakeLock)
    }
  }

  private fun computePercent(downloaded: Long, total: Long?): Int =
    if (total != null && total > 0L) ((downloaded * 100) / total).toInt().coerceIn(0, 100) else -1

  private fun acquireDownloadWakeLock(): PowerManager.WakeLock? {
    val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return null
    return try {
      pm
        .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, WAKE_LOCK_TAG)
        .also {
          it.setReferenceCounted(false)
          // Hard ceiling so a missed release can't keep the CPU awake
          // forever. Real downloads finish well under this on any
          // network worth using; if we hit it, something else is wrong.
          it.acquire(WAKE_LOCK_TIMEOUT_MS)
        }
    } catch (e: Throwable) {
      null
    }
  }

  private fun releaseSafely(wakeLock: PowerManager.WakeLock?) {
    if (wakeLock == null) return
    try {
      if (wakeLock.isHeld) wakeLock.release()
    } catch (e: Throwable) {
      // RuntimeException("WakeLock under-locked") happens when the OS
      // already released it on timeout; nothing to clean up.
    }
  }

  // -- Session caching -----------------------------------------------------

  @Synchronized
  private fun ensureSession(modelFile: File): OrtSession {
    val current = session
    if (current != null) return current
    val options = OrtSession.SessionOptions().apply {
      try {
        addNnapi(EnumSet.of(NNAPIFlags.USE_FP16))
      } catch (e: Throwable) {
        // NNAPI not available on this device — fall back to CPU.
      }
      setOptimizationLevel(OrtSession.SessionOptions.OptLevel.BASIC_OPT)
    }
    val created = environment.createSession(modelFile.absolutePath, options)
    session = created
    return created
  }

  // -- Inference + composite ----------------------------------------------

  private suspend fun runModel(
    source: Bitmap,
    session: OrtSession,
    onState: suspend (State) -> Unit
  ): Bitmap {
    val prepared = source.ensureArgb8888()

    // Letterbox the prepared bitmap to a square so the inference input
    // preserves aspect ratio. RMBG was trained on 1024x1024 inputs;
    // squashing a 1024x600 crop into 1024x1024 distorts content and
    // hurts mask quality. We pad with black instead and undo the pad
    // on the way back out.
    val side = maxOf(prepared.width, prepared.height)
    val padX = (side - prepared.width) / 2
    val padY = (side - prepared.height) / 2
    val padded = createBitmap(side, side).apply {
      val canvas = Canvas(this)
      canvas.drawColor(Color.BLACK)
      canvas.drawBitmap(prepared, padX.toFloat(), padY.toFloat(), null)
    }

    val scaled = Bitmap.createScaledBitmap(padded, MODEL_SIZE, MODEL_SIZE, true)
    // Free the padded square as soon as we've handed the data to the
    // small 1024x1024 scaled copy. For a 2048-side input that's a 16 MB
    // intermediate the JVM doesn't have to keep alive while we wait for
    // inference; bigger inputs scale linearly and benefit even more.
    padded.recycle()

    val tensorShape = longArrayOf(1, 3, MODEL_SIZE.toLong(), MODEL_SIZE.toLong())
    val inputTensor = OnnxTensor.createTensor(environment, bitmapToFloatBuffer(scaled), tensorShape)

    val maskBitmap = inputTensor.use { tensor ->
      session.run(mapOf(session.inputNames.first() to tensor)).use { output ->
        @Suppress("UNCHECKED_CAST")
        val rawMask = (output[0].value as Array<Array<Array<FloatArray>>>)[0][0]
        floatMaskToBitmap(rawMask)
      }
    }
    scaled.recycle()

    // Mask comes back at 1024x1024 (the padded square). Scale to the
    // padded resolution, then crop the actual content region back out
    // so it lines up pixel-for-pixel with `prepared`.
    val maskAtPaddedSize = Bitmap.createScaledBitmap(maskBitmap, side, side, true)
    maskBitmap.recycle()
    val maskUnpadded = Bitmap.createBitmap(
      maskAtPaddedSize,
      padX,
      padY,
      prepared.width,
      prepared.height,
    )
    maskAtPaddedSize.recycle()

    onState(State.Compositing)
    return composeMatte(prepared, maskUnpadded)
  }

  private fun floatMaskToBitmap(mask: Array<FloatArray>): Bitmap {
    val pixels = IntArray(MODEL_SIZE * MODEL_SIZE)
    var idx = 0
    for (y in 0 until MODEL_SIZE) {
      val row = mask[y]
      for (x in 0 until MODEL_SIZE) {
        val alpha = (row[x] * 255f).roundToInt().coerceIn(0, 255)
        pixels[idx++] = (alpha shl 24) or 0x00FFFFFF
      }
    }
    val bm = createBitmap(MODEL_SIZE, MODEL_SIZE)
    bm.setPixels(pixels, 0, MODEL_SIZE, 0, 0, MODEL_SIZE, MODEL_SIZE)
    return bm
  }

  private fun composeMatte(rgb: Bitmap, mask: Bitmap): Bitmap {
    val out = createBitmap(rgb.width, rgb.height)
    val canvas = Canvas(out)
    canvas.drawBitmap(rgb, 0f, 0f, null)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_IN)
    }
    canvas.drawBitmap(mask, 0f, 0f, paint)
    out.setHasAlpha(true)
    return out
  }

  private fun bitmapToFloatBuffer(bitmap: Bitmap): FloatBuffer {
    val pixels = IntArray(MODEL_SIZE * MODEL_SIZE)
    bitmap.getPixels(pixels, 0, MODEL_SIZE, 0, 0, MODEL_SIZE, MODEL_SIZE)
    val buffer = FloatBuffer.allocate(3 * MODEL_SIZE * MODEL_SIZE)
    var rOffset = 0
    var gOffset = MODEL_SIZE * MODEL_SIZE
    var bOffset = MODEL_SIZE * MODEL_SIZE * 2
    for (px in pixels) {
      buffer.put(rOffset++, Color.red(px) / 255f)
      buffer.put(gOffset++, Color.green(px) / 255f)
      buffer.put(bOffset++, Color.blue(px) / 255f)
    }
    return buffer
  }

  private fun decodeBitmap(uri: Uri): Bitmap {
    val resolver = context.contentResolver
    val opts = BitmapFactory.Options().apply {
      inMutable = false
    }
    val stream = resolver.openInputStream(uri)
      ?: throw IllegalArgumentException("Cannot open input stream for $uri")
    return stream.use {
      BitmapFactory.decodeStream(it, null, opts)
        ?: throw IllegalStateException("Failed to decode $uri")
    }
  }

  private fun Bitmap.ensureArgb8888(): Bitmap =
    if (config == Bitmap.Config.ARGB_8888) this else copy(Bitmap.Config.ARGB_8888, false)

  private val modelDirectory: File
    get() = File(context.filesDir, "ai_models").apply { mkdirs() }

  /**
   * Save a freshly-cropped bitmap to a deterministic path under cacheDir
   * so callers can hand the URI back to JS. Caller owns deletion.
   */
  fun saveAsPng(bitmap: Bitmap): File {
    val dir = File(context.cacheDir, "bg-removed").apply { mkdirs() }
    val out = File(dir, "${UUID.randomUUID()}.png")
    FileOutputStream(out).use {
      bitmap.compress(Bitmap.CompressFormat.PNG, 100, it)
    }
    return out
  }

  companion object {
    private const val MODEL_NAME = "RMBG_1.4.ort"
    private const val MODEL_SIZE = 1024
    private const val MODEL_URL =
      "https://huggingface.co/T8RIN/imagetoolbox-models/resolve/main/onnx/bgremove/RMBG_1.4.ort"
    private const val MAX_DOWNLOAD_ATTEMPTS = 3
    private const val CONNECT_TIMEOUT_MS = 30_000
    // Generous read timeout — Android can throttle the IO thread heavily
    // for ~tens of seconds when the screen turns off even with a wake
    // lock held; 5 minutes lets us ride out brief stalls without
    // surfacing as a connection error.
    private const val READ_TIMEOUT_MS = 300_000
    private const val PROGRESS_EMIT_INTERVAL_MS = 250L
    private const val WAKE_LOCK_TAG = "Phosom:bgremover-download"
    private const val WAKE_LOCK_TIMEOUT_MS = 30L * 60L * 1000L // 30 min ceiling
  }
}
