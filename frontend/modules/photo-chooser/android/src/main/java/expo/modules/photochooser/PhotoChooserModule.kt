package expo.modules.photochooser

import android.app.Activity
import android.content.ContentResolver
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.util.Log
import androidx.exifinterface.media.ExifInterface
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.InputStream
import java.util.UUID
import kotlin.math.abs

// FR-PHOTO-CHOOSER-01: 구글포토·갤러리·파일 등 외부 사진 앱 선택기를 1회만 열고 EXIF GPS·촬영일을 보존한다.
class PhotoChooserModule : Module() {
  companion object {
    private const val TAG = "PhotoChooser"
    private const val REQUEST_CODE = 44201
    private const val MAX_BYTES = 20L * 1024L * 1024L
    private const val MAX_PIXELS = 40_000_000L
    private const val MAX_LIMIT = 5
  }

  private var pending: Promise? = null
  private var maxLimit: Int = MAX_LIMIT

  private fun queryName(uri: Uri): String? {
    val resolver = appContext.reactContext?.contentResolver ?: return null
    return runCatching {
      resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
        if (cursor.moveToFirst()) cursor.getString(0) else null
      }
    }.getOrNull()
  }

  private fun openOriginalStream(resolver: ContentResolver, uri: Uri): InputStream? {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      val original = runCatching {
        resolver.openInputStream(MediaStore.setRequireOriginal(uri))
      }.getOrNull()
      if (original != null) return original
    }
    return runCatching { resolver.openInputStream(uri) }.getOrNull()
  }

  private fun extractExif(exif: ExifInterface): MutableMap<String, Any> {
    val result = mutableMapOf<String, Any>()
    val dateTime = exif.getAttribute(ExifInterface.TAG_DATETIME_ORIGINAL)
    if (!dateTime.isNullOrBlank()) {
      result["DateTimeOriginal"] = dateTime
    }
    val offset = exif.getAttribute(ExifInterface.TAG_OFFSET_TIME_ORIGINAL)
    if (!offset.isNullOrBlank()) {
      result["OffsetTimeOriginal"] = offset
    }
    val latLong = exif.latLong
    if (latLong != null && latLong.size == 2 && latLong[0].isFinite() && latLong[1].isFinite()) {
      val latRef = exif.getAttribute(ExifInterface.TAG_GPS_LATITUDE_REF)
      val lngRef = exif.getAttribute(ExifInterface.TAG_GPS_LONGITUDE_REF)
      val hasRealZero = !latRef.isNullOrBlank() && !lngRef.isNullOrBlank()
      if (latLong[0] != 0.0 || latLong[1] != 0.0 || hasRealZero) {
        result["GPSLatitude"] = abs(latLong[0])
        result["GPSLatitudeRef"] = if (latLong[0] < 0) "S" else "N"
        result["GPSLongitude"] = abs(latLong[1])
        result["GPSLongitudeRef"] = if (latLong[1] < 0) "W" else "E"
      }
    }
    return result
  }

  private fun readExifFromUri(resolver: ContentResolver, uri: Uri): Pair<MutableMap<String, Any>, String?> {
    return runCatching {
      openOriginalStream(resolver, uri)?.use { input ->
        val exif = ExifInterface(input)
        extractExif(exif) to exif.getAttribute(ExifInterface.TAG_ORIENTATION)
      }
    }.getOrNull() ?: (mutableMapOf<String, Any>() to null)
  }

  private fun copyToCache(uri: Uri): Map<String, Any?>? {
    val context = appContext.reactContext ?: return null
    val resolver = context.contentResolver
    val mime = resolver.getType(uri)?.lowercase()
    val name = queryName(uri)
    val ext = when {
      mime == "image/png" || name?.endsWith(".png", true) == true -> "png"
      mime == "image/jpeg" || mime == "image/jpg" || name?.endsWith(".jpg", true) == true || name?.endsWith(".jpeg", true) == true -> "jpg"
      mime == "image/heic" || mime == "image/heif" || name?.endsWith(".heic", true) == true || name?.endsWith(".heif", true) == true -> "heic"
      mime == "image/webp" || name?.endsWith(".webp", true) == true -> "webp"
      else -> "jpg"
    }

    val (exifMap, orientation) = readExifFromUri(resolver, uri)

    var out = File(context.cacheDir, "pick-${UUID.randomUUID()}.$ext")
    var total = 0L
    try {
      openOriginalStream(resolver, uri)?.use { input ->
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

      if (exifMap.isEmpty()) {
        runCatching {
          val fileExif = ExifInterface(out.absolutePath)
          exifMap.putAll(extractExif(fileExif))
        }
      }

      val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      BitmapFactory.decodeFile(out.absolutePath, bounds)
      if (bounds.outWidth <= 0 || bounds.outHeight <= 0 || bounds.outWidth.toLong() * bounds.outHeight.toLong() > MAX_PIXELS) {
        out.delete()
        return null
      }

      var resolvedMime = when (bounds.outMimeType?.lowercase()) {
        "image/png" -> "image/png"
        "image/jpeg", "image/jpg" -> "image/jpeg"
        else -> bounds.outMimeType?.lowercase() ?: mime ?: "image/jpeg"
      }

      // Convert HEIC/HEIF/WebP from Samsung Gallery or Google Photos into JPEG while retaining extracted EXIF.
      if (resolvedMime != "image/jpeg" && resolvedMime != "image/png") {
        val bitmap = BitmapFactory.decodeFile(out.absolutePath)
        out.delete()
        if (bitmap == null) return null
        val converted = File(context.cacheDir, "pick-${UUID.randomUUID()}.jpg")
        try {
          converted.outputStream().use { output ->
            if (!bitmap.compress(Bitmap.CompressFormat.JPEG, 92, output)) {
              converted.delete()
              return null
            }
          }
          if (!orientation.isNullOrBlank()) {
            runCatching {
              ExifInterface(converted.absolutePath).apply {
                setAttribute(ExifInterface.TAG_ORIENTATION, orientation)
                saveAttributes()
              }
            }
          }
          total = converted.length()
          if (total <= 0L || total > MAX_BYTES) {
            converted.delete()
            return null
          }
          out = converted
          resolvedMime = "image/jpeg"
        } finally {
          bitmap.recycle()
        }
      }

      Log.d(
        TAG,
        "picked authority=${uri.authority} mime=$resolvedMime gps=${exifMap.containsKey("GPSLatitude")} date=${exifMap.containsKey("DateTimeOriginal")}"
      )

      return mapOf(
        "uri" to Uri.fromFile(out).toString(),
        "fileName" to (name ?: out.name),
        "fileSize" to total.toInt(),
        "mimeType" to resolvedMime,
        "width" to bounds.outWidth,
        "height" to bounds.outHeight,
        "exif" to if (exifMap.isNotEmpty()) exifMap else null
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
      maxLimit = limit.coerceIn(1, MAX_LIMIT)

      val galleryPick = Intent(Intent.ACTION_PICK).apply {
        setDataAndType(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, "image/*")
        putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val openDocument = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
        type = "image/*"
        addCategory(Intent.CATEGORY_OPENABLE)
        putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val chooser = Intent.createChooser(galleryPick, title.ifBlank { "사진 선택" }).apply {
        putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(openDocument))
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
