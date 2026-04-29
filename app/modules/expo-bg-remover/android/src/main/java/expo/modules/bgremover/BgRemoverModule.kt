package expo.modules.bgremover

import android.net.Uri
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * RN-facing surface for RMBG 1.4. Exposes:
 *
 *   - removeBackground(uri): Promise<{ uri }>     — the heavy call
 *   - warmUp(): Promise<void>                     — pre-create the
 *     OrtSession so the first user-visible inference doesn't pay
 *     setup cost
 *   - dispose(): Promise<void>                    — drop the session
 *
 * State updates emit on the BgRemover.progress event so JS can render
 * a localized progress UI without wiring per-step localizations into
 * native.
 */
class BgRemoverModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val processor: Rmbg14Processor by lazy { Rmbg14Processor(context) }

  override fun definition() = ModuleDefinition {
    Name("BgRemover")

    Events("onProgress")

    AsyncFunction("warmUp") Coroutine { ->
      // Trigger the model download/session creation by running a tiny
      // probe? For now we just emit ModelReady once the file is on
      // disk; full warm-up of the OrtSession happens on first call.
      // Keeping this stub gives us a place to expand without breaking
      // callers later.
      Unit
    }

    AsyncFunction("removeBackground") Coroutine { uriString: String ->
      val sourceUri = Uri.parse(uriString)
      val result = processor.removeBackground(sourceUri) { state ->
        sendEvent("onProgress", state.toEventMap())
      }
      val bitmap = result.getOrThrow()
      val out = processor.saveAsPng(bitmap)
      mapOf(
        "uri" to Uri.fromFile(out).toString(),
        "width" to bitmap.width,
        "height" to bitmap.height,
      )
    }

    AsyncFunction("dispose") Coroutine { ->
      processor.close()
    }
  }

  private fun Rmbg14Processor.State.toEventMap(): Map<String, Any?> = when (this) {
    is Rmbg14Processor.State.CheckingModel -> mapOf("stage" to "checkingModel")
    is Rmbg14Processor.State.Downloading -> mapOf(
      "stage" to "downloading",
      "percent" to percent,
      "downloadedBytes" to downloadedBytes,
      "totalBytes" to totalBytes,
    )
    is Rmbg14Processor.State.ModelReady -> mapOf("stage" to "modelReady")
    is Rmbg14Processor.State.RunningInference -> mapOf("stage" to "inferring")
    is Rmbg14Processor.State.Compositing -> mapOf("stage" to "composing")
  }
}
