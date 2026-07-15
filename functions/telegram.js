import { Buffer } from 'node:buffer'
import { v4 as uuidv4 } from 'uuid'
import { getStorage } from 'firebase-admin/storage'

const TELEGRAM_API = 'https://api.telegram.org'

export function getFileUrl(botToken, filePath) {
  return `${TELEGRAM_API}/file/bot${botToken}/${filePath}`
}

export async function getTelegramFilePath(botToken, fileId) {
  const res = await fetch(
    `${TELEGRAM_API}/bot${botToken}/getFile?file_id=${fileId}`
  )
  const data = await res.json()
  if (!data.ok) throw new Error(`Telegram getFile failed: ${JSON.stringify(data)}`)
  return data.result.file_path
}

export async function downloadFile(botToken, filePath) {
  const url = getFileUrl(botToken, filePath)
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Failed to download file from Telegram: ${res.status}`)
  return res.arrayBuffer()
}

export function parseMessage(update) {
  const msg = update.message
  if (!msg) return null

  const chatId = msg.chat?.id ?? null
  const date = msg.date ? new Date(msg.date * 1000) : new Date()
  const caption = msg.caption ?? null

  if (msg.text) {
    return { type: 'text', chatId, date, text: msg.text, media: null }
  }

  if (msg.photo?.length) {
    const largest = msg.photo[msg.photo.length - 1]
    return {
      type: 'image',
      chatId,
      date,
      text: caption,
      media: { fileId: largest.file_id, mimeType: 'image/jpeg' },
    }
  }

  if (msg.video) {
    return {
      type: 'video',
      chatId,
      date,
      text: caption,
      media: {
        fileId: msg.video.file_id,
        mimeType: msg.video.mime_type ?? 'video/mp4',
        fileSize: msg.video.file_size ?? null,
        fileName: null,
      },
    }
  }

  if (msg.document) {
    const doc = msg.document
    let type = 'file'
    if (doc.mime_type?.startsWith('image/')) type = 'image'
    else if (doc.mime_type?.startsWith('video/')) type = 'video'

    return {
      type,
      chatId,
      date,
      text: caption,
      media: {
        fileId: doc.file_id,
        mimeType: doc.mime_type,
        fileSize: doc.file_size ?? null,
        fileName: doc.file_name ?? null,
      },
    }
  }

  return null
}

export async function processMediaUpload(uuid, botToken, fileId, mimeType, existingFileName) {
  const filePath = await getTelegramFilePath(botToken, fileId)
  const buffer = await downloadFile(botToken, filePath)

  const fileName = existingFileName ?? filePath.split('/').pop() ?? `file_${uuid}`
  const storagePath = `updates/${uuid}/${fileName}`
  const downloadToken = uuidv4()

  const bucket = getStorage().bucket()
  const file = bucket.file(storagePath)

  await file.save(Buffer.from(buffer), {
    metadata: {
      contentType: mimeType,
      metadata: { firebaseStorageDownloadTokens: downloadToken },
    },
  })

  const url = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(storagePath)}?alt=media&token=${downloadToken}`

  return {
    storagePath,
    url,
    fileName,
    fileSize: buffer.byteLength,
    mimeType,
  }
}
