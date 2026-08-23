import { setGlobalOptions } from 'firebase-functions/v2'
import { onRequest, onCall } from 'firebase-functions/v2/https'
import { onTaskDispatched } from 'firebase-functions/v2/tasks'
import { defineSecret } from 'firebase-functions/params'
import * as logger from 'firebase-functions/logger'
import { initializeApp, getApps } from 'firebase-admin/app'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'
import { getStorage } from 'firebase-admin/storage'
import { getFunctions } from 'firebase-admin/functions'
import { v4 as uuidv4 } from 'uuid'
import { parseMessage, processMediaUpload } from './telegram.js'
import { ImageAnnotatorClient } from '@google-cloud/vision'

setGlobalOptions({ region: 'asia-southeast1' })

const telegramBotToken = defineSecret('TELEGRAM_BOT_TOKEN')
const sharedSecrets = [telegramBotToken]

const QUEUE_PATH = 'projects/reportbuilder-180eb/locations/asia-southeast1/functions/handleTelegramMedia'

export const telegramWebhook = onRequest(
  { secrets: sharedSecrets, concurrency: 2, timeoutSeconds: 60 },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).send('Method Not Allowed')
      return
    }

    if (!getApps().length) initializeApp()
    const db = getFirestore()

    const parsed = parseMessage(req.body)
    if (!parsed) {
      res.status(200).send('OK')
      return
    }

    const uuid = uuidv4()
    const now = Timestamp.fromDate(parsed.date)

    if (parsed.media) {
      const existing = await db.collection('update_info')
        .where('fileId', '==', parsed.media.fileId)
        .limit(1)
        .get()

      if (!existing.empty) {
        logger.info('Duplicate fileId=' + parsed.media.fileId)
        res.status(200).send('OK')
        return
      }
    }

    const docData = {
      type: parsed.type,
      chatId: parsed.chatId,
      createdAt: now,
    }

    if (parsed.text) {
      docData.text = parsed.text
    }

    if (parsed.media) {
      docData.processing = true
      docData.fileId = parsed.media.fileId
    }
    await db.collection('update_info').doc(uuid).set(docData)

    if (parsed.media) {
      try {
        const taskQueue = getFunctions().taskQueue(QUEUE_PATH)
        await taskQueue.enqueue(
          {
            uuid,
            fileId: parsed.media.fileId,
            mimeType: parsed.media.mimeType,
            fileName: parsed.media.fileName,
          },
          { dispatchDeadlineSeconds: 540 },
        )
      } catch (err) {
        logger.error('Failed to enqueue task: ' + err.message)
      }
    }
    res.status(200).send('OK')
  }
)

export const retryProcessing = onCall(
  { secrets: sharedSecrets, concurrency: 1, timeoutSeconds: 60 },
  async (request) => {
    const items = request.data?.items
    if (!items?.length) return { re_enqueued: 0 }

    if (!getApps().length) initializeApp()
    const taskQueue = getFunctions().taskQueue(QUEUE_PATH)
    let count = 0

    for (const item of items) {
      if (!item.fileId || item.type === 'text') continue
      await taskQueue.enqueue(
        { uuid: item.uuid, fileId: item.fileId, mimeType: item.mimeType, fileName: item.fileName ?? null },
        { dispatchDeadlineSeconds: 540 },
      ).catch(err => logger.error('retry enqueue failed for ' + item.uuid + ': ' + err.message))
      count++
    }

    return { re_enqueued: count }
  }
)

export const handleTelegramMedia = onTaskDispatched(
  {
    retryConfig: { maxAttempts: 3, minBackoffSeconds: 10 },
    concurrency: 5,
    timeoutSeconds: 540,
    secrets: sharedSecrets,
  },
  async (req) => {
    if (!getApps().length) initializeApp()

    const { uuid, fileId, mimeType, fileName } = req.data
    if (!uuid || !fileId) {
      logger.error('Invalid task payload')
      return
    }

    logger.info('Processing media: update_info/' + uuid)

    try {
      const result = await processMediaUpload(
        uuid,
        telegramBotToken.value(),
        fileId,
        mimeType,
        fileName,
      )

      await getFirestore().collection('update_info').doc(uuid).update({
        processing: false,
        ...result,
      })

      logger.info('Media processed: update_info/' + uuid)
    } catch (err) {
      await getFirestore().collection('update_info').doc(uuid).update({
        error: err.message,
      }).catch(() => { })
      throw err
    }
  }
)

export const ocrBatch = onCall(
  { concurrency: 2, timeoutSeconds: 600 },
  async (request) => {
    const { uuids } = request.data
    if (!uuids?.length) return { processed: 0 }

    if (!getApps().length) initializeApp()
    const db = getFirestore()
    const bucket = getStorage().bucket()
    const client = new ImageAnnotatorClient()
    let processed = 0

    for (const uuid of uuids) {
      try {
        const snap = await db.collection('update_info').doc(uuid).get()
        if (!snap.exists) continue
        const data = snap.data()
        if (data.text && !/^NA(:\d+)?$/.test(data.text)) continue

        const sourcePath = data.type === 'video' ? data.thumbnailStoragePath : data.storagePath
        if (!sourcePath) continue

        const [buffer] = await bucket.file(sourcePath).download()
        const [result] = await client.textDetection({
          image: { content: buffer.toString('base64') },
        })
        const rawText = result.fullTextAnnotation?.text ?? ''

        let prevCount = 0
        const m = typeof data.text === 'string' ? data.text.match(/^NA(?::(\d+))?$/) : null
        if (m && m[1]) prevCount = parseInt(m[1], 10)
        const text = rawText || (data.type === 'video' ? `NA:${prevCount + 1}` : 'NA')

        await db.collection('update_info').doc(uuid).update({ text })
        processed++
      } catch (err) {
        logger.error(`OCR failed for ${uuid}: ${err.message}`)
      }
    }

    return { processed }
  }
)

function extractLocation(text) {
  if (!text) return null

  const cleaned = text.replace(/\s+/g, ' ').trim()

  const gpsMatch = cleaned.match(/(-?\d{1,3}\.\d{3,})\s*[,;\s]\s*(-?\d{1,3}\.\d{3,})/)
  if (gpsMatch) return `${gpsMatch[1]}, ${gpsMatch[2]}`

  const addrMatch = cleaned.match(/\d+\s+(?:Street|St|Road|Rd|Avenue|Ave|Boulevard|Blvd|Drive|Dr|Lane|Ln|Court|Ct|Way|Place|Pl|Highway|Hwy|Circle|Cir)[.,\s]+[^,;]+(?:,\s*[^,;]+)?/i)
  if (addrMatch) return addrMatch[0].trim()

  const kwMatch = cleaned.match(/(?:at|near|location|site|place|area|zone|sector|block|building|tower|complex)\s*[:=\-]?\s*([A-Z][a-zA-Z0-9\s.'-]+(?:,\s*[A-Z][a-zA-Z0-9\s.'-]+){0,2})/i)
  if (kwMatch) return kwMatch[1].trim()

  const cityCountry = cleaned.match(/([A-Z][a-zA-Z]+(?:\s[A-Z][a-zA-Z]+)*),\s*([A-Z][a-zA-Z]+(?:\s[A-Z][a-zA-Z]+)*)/)
  if (cityCountry) return `${cityCountry[1]}, ${cityCountry[2]}`

  const addrSuffix = cleaned.match(/([A-Z][a-zA-Z0-9\s.'-]+(?:,\s*[A-Z][a-zA-Z0-9\s.'-]+){0,2})\s*\d{4,6}/)
  if (addrSuffix) return addrSuffix[1].trim()

  return null
}

export const locationExtractBatch = onCall(
  { concurrency: 2, timeoutSeconds: 600 },
  async (request) => {
    const { uuids } = request.data
    if (!uuids?.length) return { processed: 0 }

    if (!getApps().length) initializeApp()
    const db = getFirestore()
    let processed = 0

    for (const uuid of uuids) {
      try {
        const snap = await db.collection('update_info').doc(uuid).get()
        if (!snap.exists) continue
        const data = snap.data()
        if (data.location) continue

        const location = extractLocation(data.text)
        if (location) {
          await db.collection('update_info').doc(uuid).update({ location })
          processed++
        }
      } catch (err) {
        logger.error(`Location extraction failed for ${uuid}: ${err.message}`)
      }
    }

    return { processed }
  }
)
