
(function(){
  const cfg = window.APP_CONFIG || {
    API_BASE_URL: "http://127.0.0.1:8000",
    ENDPOINTS: {
      VECTORIZE: "/vectorize",
      CHAT: "/chat",
      EXCEL_PARSE: "/excel/parse",
      EXCEL_ANSWER: "/excel/answer",
      RAG_EVAL: "/rag-eval",
    }
  };

  const qs = (sel, el=document) => el.querySelector(sel);
  const qsa = (sel, el=document) => [...el.querySelectorAll(sel)];
  const sectionIds = ["home", "vectorizer", "chatbot", "excel-parser", "rag-eval"];

  // Routing
  function showSection(id){
    sectionIds.forEach(sid => {
      qs("#"+sid).classList.toggle("active", sid === id);
    });
  }
  qsa("[data-section]").forEach(btn => {
    btn.addEventListener("click", () => showSection(btn.dataset.section));
  });

  // -------- Fetch helper --------
  async function apiFetch(path, options={}){
    const url = cfg.API_BASE_URL.replace(/\/$/, "") + (path.startsWith("/")? path: ("/"+path));
    const res = await fetch(url, {
      ...options,
      headers: {
        ...(options.headers || {}),
      },
    });
    if(!res.ok){
      let msg = res.status + " " + res.statusText;
      try{
        const data = await res.json();
        if(data && data.detail) msg += " - " + (Array.isArray(data.detail) ? JSON.stringify(data.detail) : data.detail);
      }catch(_){}
      throw new Error(msg);
    }
    return res;
  }

  // -------- Vectorizer --------
  const vectorizerForm = qs("#vectorizer-form");
  const vectorizerFiles = qs("#vectorizer-files");
  const vectorizerResult = qs("#vectorizer-result");

  vectorizerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if(!vectorizerFiles.files.length){
      vectorizerResult.innerHTML = '<p class="error">Please choose one or more files.</p>';
      return;
    }
    const fd = new FormData();
    [...vectorizerFiles.files].forEach(f => fd.append("files", f, f.name));

    vectorizerResult.innerHTML = '<span class="loader"></span> Uploading & vectorizing...';
    try{
      const res = await apiFetch(cfg.ENDPOINTS.VECTORIZE, { method: "POST", body: fd });
      let data = {};
      const ct = res.headers.get("content-type") || "";
      if(ct.includes("application/json")) data = await res.json();
      else data = { detail: "Vectorization complete." };
      vectorizerResult.innerHTML = `<div class="success"><strong>Success:</strong> ${escapeHtml(JSON.stringify(data))}</div>`;
    }catch(err){
      vectorizerResult.innerHTML = `<div class="error"><strong>Error:</strong> ${escapeHtml(err.message)}</div>`;
    }
  });

  // -------- Chatbot --------
  const chatWin = qs("#chat-window");
  const chatMsg = qs("#chat-message");
  const sendBtn = qs("#send-btn");
  const clearBtn = qs("#clear-btn");
  let history = [];

  function pushMessage(role, content){
    const item = document.createElement("div");
    item.className = "msg " + (role === "user" ? "user":"assistant");
    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.textContent = content;
    item.appendChild(bubble);
    chatWin.appendChild(item);
    chatWin.scrollTop = chatWin.scrollHeight;
  }

  async function sendMessage(){
    const text = chatMsg.value.trim();
    if(!text) return;
    pushMessage("user", text);
    chatMsg.value = "";
    const sending = document.createElement("div");
    sending.className = "msg assistant";
    sending.innerHTML = '<div class="bubble"><span class="loader"></span> Thinking...</div>';
    chatWin.appendChild(sending);
    chatWin.scrollTop = chatWin.scrollHeight;

    try{
      const res = await apiFetch(cfg.ENDPOINTS.CHAT, {
        method: "POST",
        headers: { "Content-Type":"application/json" },
        body: JSON.stringify({ message: text, history })
      });
      const data = await res.json();
      history.push({ role:"user", content: text });
      history.push({ role:"assistant", content: data.answer || "" });
      sending.remove();
      pushMessage("assistant", data.answer || "[No answer returned]");

      // Optional sources
      if(data.sources && Array.isArray(data.sources) && data.sources.length){
        pushMessage("assistant", "Sources:\n" + data.sources.map((s,i)=>`${i+1}. ${s}`).join("\n"));
      }
    }catch(err){
      sending.remove();
      pushMessage("assistant", "Error: " + err.message);
    }
  }
  sendBtn.addEventListener("click", sendMessage);
  chatMsg.addEventListener("keydown", (e) => {
    if(e.key === "Enter" && !e.shiftKey){
      e.preventDefault();
      sendMessage();
    }
  });
  clearBtn.addEventListener("click", () => {
    history = [];
    chatWin.innerHTML = "";
  });

  // -------- Excel Parser --------
  const excelForm = qs("#excel-parser-form");
  const excelFile = qs("#excel-parser-file");
  const excelList = qs("#excel-questions");

  excelForm.addEventListener("submit", async (e)=>{
    e.preventDefault();
    if(!excelFile.files[0]){
      excelList.innerHTML = '<p class="error">Please select an Excel file.</p>';
      return;
    }
    excelList.innerHTML = '<span class="loader"></span> Uploading & parsing for questions...';
    const fd = new FormData();
    fd.append("file", excelFile.files[0], excelFile.files[0].name);
    try{
      const res = await apiFetch(cfg.ENDPOINTS.EXCEL_PARSE, { method:"POST", body: fd });
      const data = await res.json(); // {questions: [{id, text}]}
      renderQuestions(data.questions || []);
    }catch(err){
      excelList.innerHTML = `<div class="error"><strong>Error:</strong> ${escapeHtml(err.message)}</div>`;
    }
  });

  function renderQuestions(questions){
    if(!questions.length){
      excelList.innerHTML = '<p>No questions detected.</p>';
      return;
    }
    const container = document.createElement("div");
    container.className = "card";
    questions.forEach((q, idx) => {
      const row = document.createElement("div");
      row.style.marginBottom = "12px";
      row.innerHTML = `
        <div><strong>Q${idx+1}.</strong> ${escapeHtml(q.text || String(q))}</div>
        <div style="margin-top:8px;">
          <button class="primary small" data-qidx="${idx}">Generate Answer</button>
        </div>
        <div class="answer" id="ans-${idx}" style="margin-top:8px;"></div>
      `;
      container.appendChild(row);
    });
    excelList.innerHTML = "";
    excelList.appendChild(container);

    container.querySelectorAll("button[data-qidx]").forEach(btn => {
      btn.addEventListener("click", () => handleAnswerClick(questions, parseInt(btn.dataset.qidx,10)));
    });
  }

  async function handleAnswerClick(questions, idx){
    const q = questions[idx];
    const ansDiv = qs(`#ans-${idx}`);
    ansDiv.innerHTML = '<span class="loader"></span> Generating...';
    try{
      const res = await apiFetch(cfg.ENDPOINTS.EXCEL_ANSWER, {
        method: "POST",
        headers: { "Content-Type":"application/json" },
        body: JSON.stringify({ questionId: q.id, questionText: q.text || String(q) })
      });
      const data = await res.json(); // {answer, citations?}
      ansDiv.innerHTML = `<div class="card"><div>${escapeHtml(data.answer || "[No answer]")}</div>${
        data.citations ? `<div style="margin-top:6px;opacity:.8;"><em>Citations:</em> ${escapeHtml(JSON.stringify(data.citations))}</div>`:""
      }</div>`;
    }catch(err){
      ansDiv.innerHTML = `<div class="error">${escapeHtml(err.message)}</div>`;
    }
  }

  // -------- RAG Eval --------
  const ragForm = qs("#rag-eval-form");
  const ragFile = qs("#rag-eval-file");
  const ragDownload = qs("#rag-download");
  const ragPreview = qs("#rag-preview");

  ragForm.addEventListener("submit", async (e)=>{
    e.preventDefault();
    if(!ragFile.files[0]){
      ragPreview.innerHTML = '<p class="error">Please select an Excel file.</p>';
      return;
    }
    ragDownload.innerHTML = "";
    ragPreview.innerHTML = '<span class="loader"></span> Uploading for evaluation...';
    const fd = new FormData();
    fd.append("file", ragFile.files[0], ragFile.files[0].name);
    try{
      // Expecting a file (xlsx) in response
      const res = await apiFetch(cfg.ENDPOINTS.RAG_EVAL, { method:"POST", body: fd });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);

      // Download link
      const a = document.createElement("a");
      a.href = url;
      a.download = "rag_metrics.xlsx";
      a.textContent = "Download metrics file";
      ragDownload.innerHTML = "";
      ragDownload.appendChild(a);

      // Preview the first sheet
      const arrayBuffer = await blob.arrayBuffer();
      const wb = XLSX.read(arrayBuffer, { type:"array" });
      const firstSheet = wb.SheetNames[0];
      const sheet = wb.Sheets[firstSheet];
      const json = XLSX.utils.sheet_to_json(sheet, { header: 1 }); // 2D array
      ragPreview.innerHTML = "";
      ragPreview.appendChild(arrayToTable(json));
    }catch(err){
      ragPreview.innerHTML = `<div class="error"><strong>Error:</strong> ${escapeHtml(err.message)}</div>`;
    }
  });

  // -------- Helpers --------
  function arrayToTable(arr){
    const table = document.createElement("table");
    if(!arr.length) return table;

    const thead = document.createElement("thead");
    const trh = document.createElement("tr");
    (arr[0] || []).forEach(h => {
      const th = document.createElement("th");
      th.textContent = h==null ? "" : String(h);
      trh.appendChild(th);
    });
    thead.appendChild(trh);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    arr.slice(1).forEach(row => {
      const tr = document.createElement("tr");
      (row || []).forEach(cell => {
        const td = document.createElement("td");
        td.textContent = cell==null ? "" : String(cell);
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    return table;
  }
  function escapeHtml(str){
    return String(str).replace(/[&<>"'`=\/]/g, function (s) {
      return ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;",
        '"': "&quot;", "'": "&#39;", "/": "&#x2F;",
        "`": "&#x60;", "=": "&#x3D;"
      })[s];
    });
  }

  // Default view
  showSection("home");
})();
