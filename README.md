# Quad App Frontend (No-build, Vanilla JS)

A lightweight, dependency‑free frontend for your four FastAPI apps:
1. **File Vectorizer** – upload Excel/Word/PDF, your backend chunks & vectorizes into local ChromaDB.
2. **Chatbot** – ChatGPT‑like UI. Sends user prompts to your backend and displays answers (+sources if present).
3. **Excel Parser** – upload an Excel, see detected questions, click per‑question “Generate Answer”.
4. **RAG Evaluation** – upload an Excel to evaluate; displays the returned metrics file and offers a download.

> Built with plain HTML/CSS/JS so you can drop it on any static host (GitHub Pages, S3, Nginx) without Node.js.

---

## Quick Start

1. **Configure API base URL**
   - Copy `assets/config.example.js` → `assets/config.js`
   - Edit `API_BASE_URL` and, if needed, endpoint paths to match your backend.
   - Default is `http://127.0.0.1:8000`.

2. **Serve the folder**
   - You can open `index.html` directly in a browser (file://) or serve via any static server.
   - Example (Python): `python3 -m http.server 8080` then open http://localhost:8080

3. **CORS**
   - Ensure your FastAPI has CORS enabled to allow this frontend origin.
   - Example:
     ```python
     from fastapi.middleware.cors import CORSMiddleware

     app.add_middleware(
         CORSMiddleware,
         allow_origins=["*"],  # or your domain(s)
         allow_credentials=True,
         allow_methods=["*"],
         allow_headers=["*"],
     )
     ```

---

## Expected Backend Contracts (customize in assets/config.js)

### 1) File Vectorizer
- **POST** `${API_BASE_URL}/vectorize`  
  **Body**: `multipart/form-data` with `files` (one or multiple).  
  **Response**: JSON (e.g., `{ "detail": "...", "collectionName": "...", "numChunks": 123 }`).

### 2) Chatbot
- **POST** `${API_BASE_URL}/chat`  
  **Body**: JSON `{ "message": str, "history": [{role, content}] }` (history optional).  
  **Response**: JSON `{ "answer": str, "sources": [ ... ]? }`.

> If your backend supports streaming, you can adapt `sendMessage()` to use fetch streams or SSE.

### 3) Excel Parser
- **POST** `${API_BASE_URL}/excel/parse`  
  **Body**: `multipart/form-data` with `file` (Excel).  
  **Response**: JSON `{ "questions": [{ "id": any, "text": str }] }`

- **POST** `${API_BASE_URL}/excel/answer`  
  **Body**: JSON `{ "questionId"?: any, "questionText": str }`  
  **Response**: JSON `{ "answer": str, "citations"?: any }`

### 4) RAG Evaluation
- **POST** `${API_BASE_URL}/rag-eval`  
  **Body**: `multipart/form-data` with `file` (Excel).  
  **Response**: **binary** Excel file (`.xlsx`). The UI shows a download link and previews the first sheet inline.

---

## Customization Tips

- **Branding/Theme**: Tweak colors in `assets/styles.css` (`:root` variables).
- **Endpoints**: Edit `assets/config.js` → `ENDPOINTS` object if your routes differ.
- **Auth**: If you require auth, add tokens in `apiFetch()` headers.
- **Streaming Chat**: Replace the `apiFetch` call in `sendMessage()` with a streaming implementation if your backend supports it.

---

## File Structure

```
quad-app-frontend/
├─ index.html
├─ assets/
│  ├─ styles.css
│  ├─ config.example.js
│  ├─ config.js
│  └─ app.js
└─ README.md
```

---

## FAQ

**Q: The browser blocks my requests (CORS).**  
A: Enable CORS in FastAPI (see above). Also ensure `API_BASE_URL` is correct and accessible.

**Q: Can I deploy this behind a path (e.g., /tools/)?**  
A: Yes. Because it uses relative links, you can serve it from any path.

**Q: Can we add file attachments to the chat?**  
A: Yes. Add an `<input type="file">` to the chat section and send it via `FormData` to a file-aware chat endpoint.

**Q: I need a React/Next.js version.**  
A: This is intentionally dependency-free. If you prefer React/Next, you can port the same endpoints to a React SPA.
