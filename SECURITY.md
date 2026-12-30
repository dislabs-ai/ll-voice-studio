# Security

LL-Voice Studio is made for one user on one computer. The server listens on `127.0.0.1` only and has **no password**: any program running on the same computer can call the API and MCP. Do not expose the port to a network or the internet.

แอปนี้ออกแบบให้ใช้คนเดียวบนเครื่องตัวเอง เซิร์ฟเวอร์เปิดเฉพาะ `127.0.0.1` และ**ยังไม่มีรหัสผ่าน** โปรแกรมอื่นในเครื่องเดียวกันเรียก API และ MCP ได้ ห้ามเปิดพอร์ตออกสู่เครือข่ายหรืออินเทอร์เน็ต

Report a vulnerability through a private security advisory on the GitHub repository.
