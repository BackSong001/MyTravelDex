package expo.modules.photochooser

import android.app.Activity
import android.content.Intent
import android.graphics.BitmapFactory
import android.net.Uri
import android.provider.MediaStore
import android.provider.OpenableColumns
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.UUID

// FR-PHOTO-CHOOSER-01: READ_MEDIA_IMAGES 권한 없이 구글포토·갤러리·파일 등 모든 사진 앱 선택기를 1회만 연다.
class PhotoChooserModule : Module() {
  companion object {
    private const val REQUEST_CODE = 44201
    private const val MAX_BYTES = 20L * 1024L * 1024L
  }

  private var pending: Promise? = null
  private var maxLimit: Int = 20

  private fun queryName(uri: Uri): String? {
    val resolver = appContext.reactContext?.contentResolver ?: return null
    return runCatching {
      resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
        if (cursor.moveToFirst()) cursor.getString(0) else null
      }
    }.getOrNull()
  }

  private fun copyToCache(uri: Uri): Map<String, Any?>? {
    val context = appContext.reactContext ?: return null
    val resolver = context.contentResolver
    val mime = resolver.getType(uri)?.lowercase()
    val name = queryName(uri)
    val ext = when {
      mime == "image/png" || name?.endsWith(".png", true) == true -> "png"
      mime == "image/jpeg" || mime == "image/jpg" || name?.endsWith(".jpg", true) == true || name?.endsWith(".jpeg", true) == true -> "jpg"
      else -> "jpg"
    }
    val out = File(context.cacheDir, "pick-${UUID.randomUUID()}.$ext")
    var total = 0L
    try {
      resolver.openInputStream(uri)?.use { input ->
        out.outputStream().use { output ->
          val buffer = ByteArray(16 * 1024)
          while (true) {
            val read = input.read(buffer)
            if (read <= 0) break
            total += read
            if (total > MAX_BYTES) {
              out.delete()
              return null
            }
            output.write(buffer, 0, read)
          }
        }
      } ?: run {
        out.delete()
        return null
      }
      if (total <= 0L) {
        out.delete()
        return null
      }
      val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      BitmapFactory.decodeFile(out.absolutePath, bounds)
      if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
        out.delete()
        return null
      }
      val resolvedMime = when (bounds.outMimeType?.lowercase()) {
        "image/png" -> "image/png"
        "image/jpeg", "image/jpg" -> "image/jpeg"
        else -> mime ?: "image/jpeg"
      }
      return mapOf(
        "uri" to Uri.fromFile(out).toString(),
        "fileName" to (name ?: out.name),
        "fileSize" to total.toInt(),
        "mimeType" to resolvedMime,
        "width" to bounds.outWidth,
        "height" to bounds.outHeight
      )
    } catch (_: Exception) {
      out.delete()
      return null
    }
  }

  override fun definition() = ModuleDefinition {
    Name("PhotoChooser")

    AsyncFunction("pickImages") { limit: Int, title: String, promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null) {
        promise.reject("NO_ACTIVITY", "사진 선택 화면을 열 수 없어요.", null)
        return@AsyncFunction
      }
      if (pending != null) {
        promise.reject("PICKER_BUSY", "이미 사진 선택기가 열려 있어요.", null)
        return@AsyncFunction
      }
      val multiple = limit != 1
      maxLimit = limit.coerceIn(1, 20)

      val getContent = Intent(Intent.ACTION_GET_CONTENT).apply {
        type = "image/*"
        addCategory(Intent.CATEGORY_OPENABLE)
        putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("image/jpeg", "image/png"))
        putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val galleryPick = Intent(Intent.ACTION_PICK, MediaStore.Images.Media.EXTERNAL_CONTENT_URI).apply {
        type = "image/*"
        putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val chooser = Intent.createChooser(getContent, title.ifBlank { "사진 선택" }).apply {
        putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(galleryPick))
      }

      pending = promise
      try {
        activity.startActivityForResult(chooser, REQUEST_CODE)
      } catch (e: Exception) {
        pending = null
        promise.reject("PICKER_ERROR", e.message ?: "사진 선택기를 열지 못했어요.", e)
      }
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode != REQUEST_CODE) return@OnActivityResult
      val promise = pending ?: return@OnActivityResult
      pending = null
      if (payload.resultCode != Activity.RESULT_OK || payload.data == null) {
        promise.resolve(mapOf("canceled" to true, "assets" to emptyList<Any>(), "rejectedCount" to 0, "overflow" to 0))
        return@OnActivityResult
      }
      val data = payload.data
      val uris = LinkedHashSet<Uri>()
      data?.clipData?.let { clip ->
        for (i in 0 until clip.itemCount) {
          clip.getItemAt(i)?.uri?.let { uris.add(it) }
        }
      }
      if (uris.isEmpty()) {
        data?.data?.let { uris.add(it) }
      }
      if (uris.isEmpty()) {
        promise.resolve(mapOf("canceled" to true, "assets" to emptyList<Any>(), "rejectedCount" to 0, "overflow" to 0))
        return@OnActivityResult
      }
      val cap = maxLimit
      Thread {
        val list = uris.toList()
        val overflow = (list.size - cap).coerceAtLeast(0)
        val picked = mutableListOf<Map<String, Any?>>()
        var rejected = 0
        for (uri in list.take(cap)) {
          val item = copyToCache(uri)
          if (item != null) picked.add(item) else rejected++
        }
        promise.resolve(mapOf("canceled" to false, "assets" to picked, "rejectedCount" to rejected, "overflow" to overflow))
      }.start()
    }
  }
}
