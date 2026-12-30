<img src="web/public/icon.png" width="96" alt="">

# LL-Voice Studio

สตูดิโอทำนิยายเสียงบนเครื่องของคุณเอง วางบท เลือกเสียง พากย์ทีละท่อน ฟัง แล้วอนุมัติ
*A local studio for audio stories: paste a script, pick a voice, generate line by line, listen and approve.* ([English](#english))

> รุ่นทดลอง 0.1 ส่วนตัดต่อวิดีโอยังไม่มี และตัวติดตั้ง Windows ยังไม่ได้ทดสอบบนเครื่องจริง

## ทำอะไรได้

- โครงการ เรื่อง ตอน ฉาก และท่อน เก็บใน SQLite บนเครื่อง
- พากย์ด้วยเสียงใน [VoiceStudio](https://github.com/debpalash/VoiceStudio) เลือกเสียงรายท่อน เก็บทุกเทค
- จัดบทภาษาไทยก่อนพากย์ และปรับความดังเป็น -18 LUFS
- ฟังต่อเนื่อง อนุมัติ หรือจดว่าต้องแก้
- ให้โปรแกรม AI สั่งงานผ่าน MCP (การอนุมัติเสียงยังเป็นของคุณ)
- หน้าจอภาษาไทยและอังกฤษ

## สิ่งที่ต้องมี

| | |
|---|---|
| ffmpeg | macOS: `brew install ffmpeg` · Windows: `winget install Gyan.FFmpeg` |
| VoiceStudio | ติดตั้ง สร้างเสียงอย่างน้อย 1 เสียง และเปิดค้างไว้ตอนพากย์ |

เปิดแอปแล้วดูหน้า **ตั้งค่าระบบ** เพื่อตรวจว่าครบหรือยัง

ใช้เฉพาะเสียงของคุณเอง หรือเสียงที่เจ้าของอนุญาต

## เริ่มใช้

1. เพิ่มโครงการ
2. เปิดโครงการ กด **เพิ่มตอน** แล้ววางบท (หนึ่งบรรทัดเป็นหนึ่งท่อน บรรทัดว่างคือขึ้นฉากใหม่)
3. เลือกเสียงคนเล่า กดท่อน แล้วกด **พากย์ใหม่**
4. ฟัง แล้วกด **อนุมัติ**

## ติดตั้ง

ตัวติดตั้งยังไม่ได้ลงลายเซ็น ระบบจะเตือนตอนเปิดครั้งแรก

- **macOS (ชิป Apple):** เปิด `.dmg` ลากไป Applications ถ้าถูกบล็อก ไปที่ System Settings → Privacy & Security → Open Anyway
- **Windows:** เปิด `Setup.exe` ถ้าขึ้น SmartScreen กด More info → Run anyway

## สำหรับนักพัฒนา

ต้องใช้ Node 22.18 ขึ้นไป (`nvm use`)

```bash
npm install
npm test            # ทดสอบ API (ต้องมี ffmpeg)
npm run dev:server  # เซิร์ฟเวอร์ที่ 127.0.0.1:8792
npm run app         # เปิดเป็นแอป
npm run dist:mac    # สร้าง .dmg
npm run dist:win    # สร้างตัวติดตั้ง Windows
npm run notices     # อัปเดต THIRD-PARTY-NOTICES.md
```

ตัวแปรที่ตั้งได้: `PORT`, `DATA_DIR`, `VOICESTUDIO_URL`

## English

LL-Voice Studio keeps projects, stories and takes in a local SQLite database, generates Thai voiceovers through [VoiceStudio](https://github.com/debpalash/VoiceStudio), and lets AI tools drive it over MCP. The interface is available in Thai and English. You need ffmpeg and a running VoiceStudio; the **System setup** page checks both. Voice generation is currently set to Thai. Video editing is not built yet and the Windows installer is untested.

## License

[AGPL-3.0](LICENSE) © 2026 DisLabs · [Third-party notices](THIRD-PARTY-NOTICES.md)

VoiceStudio is a separate project with its own license; its voice models have their own terms. This project is not affiliated with it.

ข้อมูลหลักหมวด topic มาจาก IAB Tech Lab Content Taxonomy 3.1 (CC BY 3.0)
