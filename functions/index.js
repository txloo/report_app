const functions = require("firebase-functions");
const admin = require("firebase-admin");
const axios = require("axios");
const { randomUUID } = require("crypto");
const sharp = require("sharp");

admin.initializeApp();

const db = admin.firestore();
const bucket = admin.storage().bucket();

const TELEGRAM_TOKEN = process.env.TELEGRAM_BOT_TOKEN;

exports.telegramWebhook = functions.region("asia-southeast1").https.onRequest(async (req, res) => {
  if (!TELEGRAM_TOKEN) {
    functions.logger.error("TELEGRAM_BOT_TOKEN not set");
    res.status(500).send("Bot token not configured");
    return;
  }

  try {
    const update = req.body;

    if (!update || !update.message) {
      res.sendStatus(200);
      return;
    }

    const msg = update.message;
    const chatId = msg.chat.id;
    const chatTitle = msg.chat.title || msg.chat.first_name || `Chat ${chatId}`;
    const messageId = msg.message_id;
    const text = msg.text || "";
    const caption = msg.caption || "";
    const fileId = msg.document?.file_id || msg.photo?.[msg.photo.length - 1]?.file_id || null;
    const mimeType = msg.document?.mime_type || (msg.photo ? "image/jpeg" : null);
    const fileName = msg.document?.file_name || (msg.photo ? `photo_${messageId}.jpg` : null);

    let fileUrl = null;
    let storagePath = null;

    if (fileId) {
      const path = `files/${chatId}/${randomUUID()}_${fileName}`;

      try {
        const getFileUrl = `https://api.telegram.org/bot${TELEGRAM_TOKEN}/getFile?file_id=${fileId}`;
        const fileInfo = await axios.get(getFileUrl);
        const remotePath = fileInfo.data.result.file_path;
        const downloadUrl = `https://api.telegram.org/file/bot${TELEGRAM_TOKEN}/${remotePath}`;

        const response = await axios({ url: downloadUrl, responseType: "stream" });

        const file = bucket.file(path);

        await new Promise((resolve, reject) => {
          response.data
            .pipe(file.createWriteStream({ metadata: { contentType: mimeType } }))
            .on("finish", resolve)
            .on("error", reject);
        });

        await file.makePublic();
        storagePath = path;
        fileUrl = `https://storage.googleapis.com/${bucket.name}/${path}`;
      } catch (fileError) {
        functions.logger.error("File download/upload failed:", fileError);
      }
    }

    await db.collection("chats").doc(String(chatId)).set({
      chatId: chatId,
      title: chatTitle,
      lastMessageAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });

    await db.collection("messages").add({
      chatId: chatId,
      messageId: messageId,
      text: text,
      caption: caption,
      fileName: fileName,
      mimeType: mimeType,
      fileId: fileId,
      storagePath: storagePath,
      fileUrl: fileUrl,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    res.sendStatus(200);
  } catch (error) {
    functions.logger.error("Webhook error:", error);
    res.sendStatus(200);
  }
});

exports.generatePdf = functions.region("asia-southeast1").https.onRequest(async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  try {
    functions.logger.info("generatePdf body:", JSON.stringify(req.body, null, 2));
    const { items } = req.body;
    if (!items?.length) {
      res.status(400).json({ error: "No items provided" });
      return;
    }

    const { PDFDocument, rgb, StandardFonts } = require("pdf-lib");

    const PAGE_WIDTH = 595.28;
    const PAGE_HEIGHT = 841.89;
    const MARGIN = 40;
    const GAP = 10;
    const IMAGE_W = 165;
    const IMAGE_H = 120;
    const COLS = 2;
    const ROWS = 4;
    const PER_PAGE = 8;
    const HEADER_H = 14;
    const LINE_H = 14;

    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);

    let topY = PAGE_HEIGHT - MARGIN - HEADER_H - 10;
    let page = null;

    function addPage() {
      const p = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      p.drawText("Report", {
        x: MARGIN,
        y: PAGE_HEIGHT - MARGIN,
        size: 14, font,
        color: rgb(0.1, 0.1, 0.1),
      });
      p.drawText(`Page ${doc.getPageCount()}`, {
        x: PAGE_WIDTH - MARGIN - 40,
        y: PAGE_HEIGHT - MARGIN,
        size: 10, font,
        color: rgb(0.5, 0.5, 0.5),
      });
      return p;
    }

    function ensureSpace(needed) {
      if (!page || topY - needed < MARGIN) {
        page = addPage();
        topY = PAGE_HEIGHT - MARGIN - HEADER_H - 10;
      }
    }

    function truncate(text, maxW, size) {
      if (font.widthOfTextAtSize(text, size) <= maxW) return text;
      while (text.length > 0 && font.widthOfTextAtSize(text + "...", size) > maxW) {
        text = text.slice(0, -1);
      }
      return text + "...";
    }

    const COL_W = (PAGE_WIDTH - 2 * MARGIN - 2 * GAP) / 3;
    const CELL_H = IMAGE_H;

    let rowImages = [];

    function flushRow() {
      if (rowImages.length === 0) return;
      const count = rowImages.length;

      ensureSpace(CELL_H + 40);
      topY -= 2 * LINE_H;

      let cursorX = MARGIN;

      for (let j = 0; j < count; j++) {
        const ri = rowImages[j];
        const cellBottom = topY - CELL_H;

        const scale = Math.min(COL_W / ri.image.width, CELL_H / ri.image.height);
        const drawW = ri.image.width * scale;
        const drawH = ri.image.height * scale;
        const ox = (COL_W - drawW) / 2;
        const oy = (CELL_H - drawH) / 2;

        page.drawImage(ri.image, { x: cursorX + ox, y: cellBottom + oy, width: drawW, height: drawH });

        const ts = ri.createdAt ? new Date(ri.createdAt).toLocaleString() : "";
        page.drawText(truncate(ts, COL_W, 8), {
          x: cursorX,
          y: topY + 2,
          size: 8, font,
          color: rgb(0.4, 0.4, 0.4),
        });

        if (ri.caption) {
          page.drawText(truncate(ri.caption, COL_W, 11), {
            x: cursorX,
            y: cellBottom - 14,
            size: 11, font,
            color: rgb(0.2, 0.2, 0.2),
          });
        }

        cursorX += COL_W + GAP;
      }

      topY -= CELL_H + 20;
      rowImages = [];
    }

    for (const item of items) {
      if (item.storagePath) {
        let image;
        try {
          let [fileBuffer] = await bucket.file(item.storagePath).download();
          try {
            fileBuffer = await sharp(fileBuffer)
              .rotate()
              .resize(800, 800, { fit: "inside", withoutEnlargement: true })
              .toBuffer();
          } catch (sharpErr) {
            functions.logger.warn(`Sharp resize failed, using original: ${sharpErr.message}`);
          }
          image = item.mimeType === "image/png"
            ? await doc.embedPng(fileBuffer)
            : await doc.embedJpg(fileBuffer);
        } catch (err) {
          functions.logger.error(`Failed to embed image ${item.storagePath}:`, err);
          continue;
        }

        rowImages.push({
          image,
          caption: item.caption,
          fileName: item.fileName,
          createdAt: item.createdAt,
        });

        if (rowImages.length === 3) flushRow();
      } else if (item.text) {
        flushRow();
        const lines = item.text.split("\n");
        const needed = (lines.length + 2) * LINE_H;
        ensureSpace(needed);

        topY -= 2 * LINE_H;

        for (const line of lines) {
          topY -= LINE_H;
          page.drawText(line, {
            x: MARGIN,
            y: topY,
            size: 16, font,
            color: rgb(0.2, 0.2, 0.2),
          });
        }
      }
    }

    flushRow();

    const pdfBytes = await doc.save();

    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yy = String(now.getFullYear()).slice(-2);
    const name = `reports/report_${dd}_${mm}_${yy}_${randomUUID()}.pdf`;
    const file = bucket.file(name);
    await file.save(pdfBytes, { metadata: { contentType: "application/pdf" } });
    await file.makePublic();
    const url = `https://storage.googleapis.com/${bucket.name}/${name}`;

    await db.collection("reports").add({
      url,
      storagePath: name,
      imageCount: items.length,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    functions.logger.info(`PDF generated: ${name}`);
    res.json({ url });
  } catch (error) {
    functions.logger.error("PDF generation failed:", error);
    res.status(500).json({ error: error.message });
  }
});


