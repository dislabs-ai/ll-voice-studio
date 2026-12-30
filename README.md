<div align="center">

**ไทย** · [English](#english)

<img src="web/public/icon.png" width="96" alt="LL-Voice Studio">

# LL-Voice Studio

### สตูดิโอนิยายเสียงบนเครื่องของคุณ

**วางบท เลือกเสียง พากย์ทีละท่อน ฟัง แล้วอนุมัติ**

[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-f4c430?style=flat-square)](LICENSE)
[![macOS | Windows](https://img.shields.io/badge/macOS%20%7C%20Windows-4493F8?style=flat-square)](#ติดตั้ง)
[![Version 0.1](https://img.shields.io/badge/version-0.1-0f766e?style=flat-square)](#)

[เริ่มใช้](#เริ่มใช้) · [หน้าจอ](#หน้าจอ) · [Workflow](#workflow) · [ทำอะไรได้](#ทำอะไรได้) · [Roadmap](#roadmap) · [เชื่อมต่อ AI](#เชื่อมต่อ-ai) · [FAQ](#faq) · [English](#english)

</div>

> [!IMPORTANT]
> รุ่นทดลอง 0.1 ส่วนตัดต่อวิดีโอยังไม่มี และตัวติดตั้ง Windows ยังไม่ได้ทดสอบบนเครื่องจริง

<div align="center">

<img src="docs/screenshots/episode.png" alt="หน้าตอนของ LL-Voice Studio: พากย์ทีละท่อน ฟังเทค และอนุมัติเสียง" width="1200">

</div>

LL-Voice Studio เก็บโครงการ เรื่อง ตอน และเทคเสียงใน SQLite บนเครื่อง พากย์ภาษาไทยผ่าน VoiceStudio แล้วให้คุณฟังและอนุมัติทีละท่อน โปรแกรม AI เรียกงานผ่าน MCP ได้ แต่การอนุมัติเสียงยังเป็นของคุณ

เปิดหน้า **ตั้งค่าระบบ** เพื่อตรวจ ffmpeg และ VoiceStudio ก่อนพากย์ ใช้เฉพาะเสียงของคุณเอง หรือเสียงที่เจ้าของอนุญาต

## เริ่มใช้

ต้องมี [ffmpeg](https://ffmpeg.org/) และ [VoiceStudio](https://github.com/debpalash/VoiceStudio) ที่สร้างเสียงอย่างน้อย 1 เสียง แล้วเปิด VoiceStudio ค้างไว้ตอนพากย์

| | |
|---|---|
| ffmpeg | macOS: `brew install ffmpeg` · Windows: `winget install Gyan.FFmpeg` |
| VoiceStudio | ติดตั้ง สร้างเสียง แล้วเปิดค้างไว้ |

1. เพิ่มโครงการ
2. เปิดโครงการ กด **เพิ่มตอน** แล้ววางบท หนึ่งบรรทัดเป็นหนึ่งท่อน บรรทัดว่างคือขึ้นฉากใหม่
3. เลือกเสียงคนเล่า กดท่อน แล้วกด **พากย์ใหม่**
4. ฟัง แล้วกด **อนุมัติ**

## ติดตั้ง

ตัวติดตั้งยังไม่ได้ลงลายเซ็น ระบบจะเตือนตอนเปิดครั้งแรก

- **macOS (ชิป Apple):** เปิด `.dmg` ลากไป Applications ถ้าถูกบล็อก ไปที่ System Settings → Privacy & Security → Open Anyway
- **Windows:** เปิด `Setup.exe` ถ้าขึ้น SmartScreen กด More info → Run anyway

## หน้าจอ

<table>
<tbody>
<tr>
<td width="50%">
<img src="docs/screenshots/projects.png" alt="หน้าโครงการ พร้อมรายการโครงการและ Roadmap">
<p><strong>โครงการ</strong><br>สร้างโครงการ เปิดเรื่องที่มีอยู่ และดู Roadmap ในหน้าแรก</p>
</td>
<td width="50%">
<img src="docs/screenshots/project.png" alt="หน้าโครงการที่แสดงตอนและแถบความคืบหน้าการอนุมัติ">
<p><strong>ตอนทั้งหมด</strong><br>ดูจำนวนท่อนที่พากย์แล้ว และท่อนที่อนุมัติแล้วของแต่ละตอน</p>
</td>
</tr>
<tr>
<td width="50%">
<img src="docs/screenshots/episode.png" alt="หน้าตอนสำหรับเลือกเสียง พากย์ ฟังเทค และอนุมัติ">
<p><strong>พากย์และอนุมัติ</strong><br>เลือกเสียงคนเล่า พากย์รายท่อน เทียบเทค แล้วอนุมัติหรือจดว่าต้องแก้</p>
</td>
<td width="50%">
<img src="docs/screenshots/connect.png" alt="หน้าเชื่อมต่อ AI พร้อม Workflow และที่อยู่ MCP">
<p><strong>เชื่อมต่อ AI</strong><br>ดู Workflow คัดลอกที่อยู่ MCP และตั้งค่าโปรแกรม AI ที่ใช้</p>
</td>
</tr>
<tr>
<td width="50%">
<img src="docs/screenshots/settings.png" alt="หน้าตั้งค่าระบบที่ตรวจ ffmpeg VoiceStudio และพื้นที่ว่าง">
<p><strong>ตั้งค่าระบบ</strong><br>ตรวจ ffmpeg, VoiceStudio, จำนวนเสียง และพื้นที่ว่างก่อนเริ่มพากย์</p>
</td>
<td width="50%">
<img src="web/public/workflow.jpg" alt="Workflow จาก Claude ผ่าน MCP ไปยัง LL-Voice Studio แล้วแปลงเป็นเสียง">
<p><strong>Workflow</strong><br>Claude หรือ AI อื่นสั่งแอปผ่าน MCP แล้วแอปส่งบทไปเครื่องยนต์เสียง</p>
</td>
</tr>
</tbody>
</table>

## Workflow

<img src="web/public/workflow.jpg" alt="Claude สั่ง LL-Voice Studio ผ่าน MCP แล้วแปลงเป็นเสียงผ่าน Voice Engine">

Claude หรือ AI อื่นเรียก LL-Voice Studio ผ่าน MCP แล้วแอปส่งบทไปแปลงเป็นเสียง การอนุมัติเสียงยังเป็นของคุณ

เครื่องยนต์เสียงที่แอปใช้พากย์ตอนนี้คือ VoiceStudio ในเครื่อง ต้องเปิดค้างไว้ ภาพแสดง ElevenLabs และ engine อื่นเป็นทางที่ตั้งใจไว้ ส่วนหน้า **เชื่อมต่อ AI** ใส่ ElevenLabs เป็น MCP คู่กัน เสียงที่สร้างจาก ElevenLabs ยังไม่เข้าแอปนี้อัตโนมัติ

## ทำอะไรได้

- โครงการ เรื่อง ตอน ฉาก และท่อน เก็บใน SQLite บนเครื่อง
- พากย์ด้วยเสียงใน [VoiceStudio](https://github.com/debpalash/VoiceStudio) เลือกเสียงรายท่อน เก็บทุกเทค
- จัดบทภาษาไทยก่อนพากย์ และปรับความดังเป็น -18 LUFS
- ฟังต่อเนื่อง อนุมัติ หรือจดว่าต้องแก้
- ให้โปรแกรม AI สั่งงานผ่าน MCP โดยไม่เปิดเครื่องมืออนุมัติเสียง
- ข้อมูลหลักหัวข้อ รูปแบบ บริการ ช่องทาง และสัดส่วนภาพ
- หน้าจอภาษาไทยและอังกฤษ

## Roadmap

<img src="web/public/roadmap.jpg" alt="Roadmap LL-Voice Studio จากบท พากย์ อนุมัติเสียง ไปจนถึงตัดต่อ">

ลำดับในภาพคือ บท → พากย์ → อนุมัติเสียง → แบ่งช็อตตามความยาวเสียง → สั่ง AI ตาม limit → อนุมัติภาพ/คลิป → ใส่เพลงและเสียงประกอบ → ตัดต่อ

ตอนนี้แอปวางบท พากย์ทีละท่อนผ่าน Voice Engine และอนุมัติเสียงได้แล้ว ขั้นถัดไปในภาพคือแบ่งช็อตตามความยาวเสียง ส่วนสร้างภาพ ใส่เพลง และตัดต่อยังไม่มี

## เชื่อมต่อ AI

เปิดแอปค้างไว้ แล้วไปที่หน้า **เชื่อมต่อ AI** เพื่อคัดลอกที่อยู่ MCP ค่าที่หน้านี้ให้ไว้ยังไม่ได้ลองกับโปรแกรมจริงทุกตัว ถ้าต่อไม่ได้ให้ดูเอกสารของโปรแกรมนั้น

ตัวอย่างสำหรับ Cursor:

```json
{
  "mcpServers": {
    "ll-voice-studio": {
      "url": "http://127.0.0.1:8793/mcp"
    }
  }
}
```

แอปที่เปิดจากตัวติดตั้งใช้พอร์ต `8793` ถ้าพอร์ตนั้นไม่ว่างจะเลือกพอร์ตอื่น ที่อยู่จริงดูจากหน้า **เชื่อมต่อ AI** ตอนรันเซิร์ฟเวอร์นักพัฒนา ที่อยู่คือ `http://127.0.0.1:8792/mcp`

เครื่องมือ MCP ดูโครงการ ตอน เสียง งานพากย์ และเทคได้ สั่งพากย์ท่อน และจดว่าต้องแก้ได้ ไม่มีเครื่องมืออนุมัติเสียง

## FAQ

<details>
<summary><strong>ต้องต่ออินเทอร์เน็ตไหม</strong></summary>

งานในแอปและการพากย์ผ่าน VoiceStudio ทำบนเครื่องนี้ เซิร์ฟเวอร์เปิดเฉพาะ `127.0.0.1`

</details>

<details>
<summary><strong>ทำไมต้องเปิด VoiceStudio ค้างไว้</strong></summary>

แอปส่งบทไปให้ VoiceStudio แปลงเป็นเสียง ถ้า VoiceStudio ปิดอยู่ หน้าตั้งค่าระบบจะแจ้งว่ายังไม่พร้อม

</details>

<details>
<summary><strong>AI อนุมัติเสียงแทนได้ไหม</strong></summary>

ไม่ได้ MCP สั่งพากย์และจดท่อนที่ต้องแก้ได้ การอนุมัติยังต้องกดในแอป

</details>

<details>
<summary><strong>ใช้ ElevenLabs ได้ไหม</strong></summary>

หน้าเชื่อมต่อ AI ใส่ ElevenLabs เป็น MCP คู่กัน เสียงที่สร้างจาก ElevenLabs ยังไม่เข้าแอปนี้อัตโนมัติ การพากย์ในแอปตอนนี้ใช้ VoiceStudio

</details>

<details>
<summary><strong>ใช้เสียงของใครได้บ้าง</strong></summary>

ใช้เฉพาะเสียงของคุณเอง หรือเสียงที่เจ้าของอนุญาต

</details>

<details>
<summary><strong>เปิดแอปให้เครื่องอื่นในเครือข่ายใช้ได้ไหม</strong></summary>

ไม่ได้ แอปนี้ออกแบบให้ใช้คนเดียวบนเครื่องตัวเอง และยังไม่มีรหัสผ่าน ดู [SECURITY.md](SECURITY.md)

</details>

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

รายงานช่องโหว่ตาม [SECURITY.md](SECURITY.md)

## English

<div align="center">

### A local studio for audio stories

**Paste a script, pick a voice, generate line by line, listen and approve.**

[Quick start](#quick-start) · [Screenshots](#screenshots) · [Workflow](#workflow-1) · [Features](#features) · [Roadmap](#roadmap-1) · [Connect AI](#connect-ai) · [FAQ](#faq-1)

</div>

> [!IMPORTANT]
> Experimental 0.1. Video editing is not built yet, and the Windows installer is untested on a real machine.

LL-Voice Studio keeps projects, stories, episodes and takes in a local SQLite database, generates Thai voiceovers through [VoiceStudio](https://github.com/debpalash/VoiceStudio), and lets AI tools drive it over MCP. You listen and approve each line. Voice generation is currently set to Thai.

Open **System setup** to check ffmpeg and VoiceStudio before you generate audio. Use only your own voice, or a voice you have permission to use.

### Quick start

You need ffmpeg and VoiceStudio with at least one voice. Keep VoiceStudio open while generating.

1. Add a project
2. Open the project, choose **Add episode**, and paste the script. One line is one segment; a blank line starts a new scene
3. Pick a narrator, select a line, then choose **Generate**
4. Listen, then choose **Approve**

Install: on macOS with Apple silicon, open the `.dmg` and drag the app to Applications. If macOS blocks it, use System Settings → Privacy & Security → Open Anyway. On Windows, open `Setup.exe`. If SmartScreen appears, choose More info → Run anyway. The installers are unsigned.

### Screenshots

<table>
<tbody>
<tr>
<td width="50%"><img src="docs/screenshots/projects.png" alt="Projects page with the product roadmap"></td>
<td width="50%"><img src="docs/screenshots/project.png" alt="Project page with episode progress"></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/episode.png" alt="Episode page for voicing and approving lines"></td>
<td width="50%"><img src="docs/screenshots/connect.png" alt="Connect AI page with the workflow diagram"></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/settings.png" alt="System setup checks for ffmpeg and VoiceStudio"></td>
<td width="50%"><img src="web/public/roadmap.jpg" alt="Roadmap from script and voiceover through edit and export"></td>
</tr>
</tbody>
</table>

### Workflow

<img src="web/public/workflow.jpg" alt="Claude calls LL-Voice Studio over MCP, then audio is made through a Voice Engine">

Claude or another AI calls LL-Voice Studio over MCP, then the app sends the script to a voice engine. Approving audio stays with you. The engine used for voiceovers in the app today is VoiceStudio on this computer, and it must stay open. The diagram also shows ElevenLabs and other engines as intended paths. The **Connect AI** page lists ElevenLabs as a companion MCP; audio from ElevenLabs is not imported into this app automatically.

### Features

- Projects, stories, episodes, scenes and lines stored in local SQLite
- Voice each line with [VoiceStudio](https://github.com/debpalash/VoiceStudio) and keep every take
- Thai script cleanup before voicing, and loudness normalized to -18 LUFS
- Continuous playback, approve, or mark a line for a fix
- MCP tools for AI clients, with no approve-audio tool
- Master data for topic, format, service, platform and aspect ratio
- Thai and English interface

### Roadmap

<img src="web/public/roadmap.jpg" alt="LL-Voice Studio roadmap from script and voiceover through edit and export">

The diagram runs from script, voiceover, and approve voice to splitting shots by audio length, generating by limit, approving visuals, music and SFX, then edit and export. The app can already take a script, voice each line through the voice engine, and approve audio. The next step on the diagram is splitting shots by audio length. Image generation, music, and editing are not built yet.

### Connect AI

Keep the app open and copy the MCP address from **Connect AI**. The packaged app listens on port `8793` when that port is free. The development server uses `http://127.0.0.1:8792/mcp`. Per-program settings on that page have not been tried in every client.

MCP can list projects, episodes, voices, jobs and takes, queue a line, and mark a line for a fix. It cannot approve audio.

### FAQ

<details>
<summary><strong>Does this need the internet?</strong></summary>

The app and VoiceStudio voiceovers run on this computer. The server listens on `127.0.0.1` only.

</details>

<details>
<summary><strong>Why must VoiceStudio stay open?</strong></summary>

The app sends lines to VoiceStudio to generate audio. **System setup** reports when VoiceStudio is not running.

</details>

<details>
<summary><strong>Can an AI approve audio?</strong></summary>

No. MCP can queue a take and mark a line for a fix. Approval stays in the app.

</details>

<details>
<summary><strong>Can I use ElevenLabs?</strong></summary>

**Connect AI** lists ElevenLabs as a companion MCP. Audio from ElevenLabs is not imported into this app automatically. Voiceovers in the app currently use VoiceStudio.

</details>

<details>
<summary><strong>Whose voice can I use?</strong></summary>

Use only your own voice, or a voice you have permission to use.

</details>

<details>
<summary><strong>Can other computers on the network use the app?</strong></summary>

No. LL-Voice Studio is for one user on one computer and has no password. See [SECURITY.md](SECURITY.md).

</details>

## License

[AGPL-3.0](LICENSE) © 2026 DisLabs · [Third-party notices](THIRD-PARTY-NOTICES.md)

VoiceStudio is a separate project with its own license; its voice models have their own terms. This project is not affiliated with it.

ข้อมูลหลักหมวด topic มาจาก IAB Tech Lab Content Taxonomy 3.1 (CC BY 3.0)
