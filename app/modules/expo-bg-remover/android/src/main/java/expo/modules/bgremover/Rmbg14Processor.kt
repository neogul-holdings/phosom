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

  private suspend fun ensureModelDownloaded(onState: suspend (State) -> Unit): File {
    val modelFile = File(modelDirectory, MODEL_NAME)
    if (modelFile.exists() && modelFile.length() > 0L) {
      onState(State.ModelReady)
      return modelFile
    }

    val tempFile = File(modelDirectory, "$MODEL_NAME.tmp")
    val connection = (URL(MODEL_URL).openConnection() as HttpURLConnection).apply {
      connectTimeout = 15_000
      readTimeout = 60_000
      requestMethod = "GET"
    }
    try {
      connection.connect()
      if (connection.responseCode !in 200..299) {
        error("RMBG model download failed: HTTP ${connection.responseCode}")
      }

      val totalBytes = connection.contentLengthLong.takeIf { it > 0L }
      onState(State.Downloading(percent = 0, downloadedBytes = 0L, totalBytes = totalBytes))

      connection.inputStream.use { input ->
        FileOutputStream(tempFile).use { output ->
          val buffer = ByteArray(DEFAULT_BUFFER_SIZE)
          var downloaded = 0L
          while (true) {
            val read = input.read(buffer)
            if (read < 0) break
            output.write(buffer, 0, read)
            downloaded += read
            val percent = if (totalBytes != null && totalBytes > 0L) {
              ((downloaded * 100) / totalBytes).toInt().coerceIn(0, 100)
            } else {
              -1
            }
            onState(State.Downloading(percent, downloaded, totalBytes))
          }
        }
      }

      if (modelFile.exists()) modelFile.delete()
      if (!tempFile.renameTo(modelFile)) {
        error("Could not store the RMBG model file.")
      }
      onState(State.ModelReady)
    } finally {
      connection.disconnect()
      if (tempFile.exists() && (!modelFile.exists() || modelFile.length() <= 0L)) {
        tempFile.delete()
      }
    }
    return modelFile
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
  }
}
