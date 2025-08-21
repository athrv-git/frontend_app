
// Copy this file to config.js and edit API_BASE_URL to match your FastAPI backend.
// Example: http://localhost:8000 or https://your-domain.com
window.APP_CONFIG = {
  API_BASE_URL: "http://localhost:8000",
  ENDPOINTS: {
    VECTORIZE: "/vectorize",           // POST multipart/form-data: files[]
    CHAT: "/chat",                     // POST JSON: { message, history? }
    EXCEL_PARSE: "/excel/parse",       // POST multipart/form-data: file
    EXCEL_ANSWER: "/excel/answer",     // POST JSON: { questionId?, questionText? }
    RAG_EVAL: "/rag-eval"              // POST multipart/form-data: file -> returns xlsx
  }
};
