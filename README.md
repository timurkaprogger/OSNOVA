# ANAPIE: AI-Powered Analytics Dashboard

ANAPIE is an intelligent, full-cycle data analysis platform. It allows users to upload unstructured data (such as PDFs, receipts, text documents, or schedules) as well as structured CSV files, automatically parse them using local AI models, and instantly generate interactive analytical dashboards.

The platform eliminates the need for manual data cleaning and chart configuration. ANAPIE automatically determines the best visualization methods, profiles the data, identifies outliers, and utilizes Agentic Web Search to suggest real-world solutions to data anomalies.

## Key Features

1. **Automated Parsing (ETL System)**
   Upload images (via EasyOCR), PDF documents (via pdfplumber), Word, or Excel files. The platform extracts the raw text, and a local LLM (Ollama) transforms it into a structured tabular format based on the specified columns.
2. **AI-Driven Dashboards (Smart BI)**
   Upon dataset selection, the engine profiles the data statistics (min, max, mean, null rates, unique counts) and intelligently assigns the most appropriate widgets (Pie, Bar, Scatter, Line) for visualization. No manual configuration is required.
3. **Agentic Web Search**
   If the dataset reveals anomalies or negative trends (e.g., increased expenses or poor metrics), the AI conducts a background search using the Wikipedia API or DuckDuckGo. It then embeds relevant links and solutions directly into the dashboard.
4. **Data Query Chat (Natural Language Query)**
   Users can interrogate their datasets using natural language. The system translates the question into a JSON specification, executes a rapid Pandas aggregation, and formulates an exact, data-backed textual answer.
5. **PDF Reporting & Smart Alerts**
   Export beautifully formatted PDF reports with a single click. The algorithm also proactively flags statistical anomalies with critical alerts.

## Technology Stack

- **Backend:** Python 3.10+, FastAPI, Pandas, SQLAlchemy, EasyOCR
- **Frontend:** React 19, Vite, Recharts, html2pdf.js
- **AI / LLM:** Ollama (default local model: `qwen2.5:7b`)
- **Database:** SQLite

## Local Installation Guide

### 1. AI Setup (Ollama)
The project utilizes local neural networks to ensure absolute data privacy.
1. Download and install Ollama from https://ollama.com.
2. Open a terminal and download the recommended model:
   ```bash
   ollama run qwen2.5:7b
   ```
3. Ensure the Ollama service is running (defaults to http://localhost:11434).

### 2. Backend Setup (FastAPI)
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Create and activate a virtual environment:
   ```bash
   python -m venv venv
   # Windows:
   .\venv\Scripts\activate
   # Mac/Linux:
   source venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Start the server:
   ```bash
   python -m uvicorn main:app --reload
   ```
   The backend API will be available at http://127.0.0.1:8000. Data is automatically persisted to a local `transactions.db` SQLite file.

### 3. Frontend Setup (React)
1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
   The application will be accessible at http://localhost:5173.

## Usage Instructions

1. Navigate to the "ETL" tab.
2. Upload a supported file format (e.g., PDF or image).
3. Specify the target columns or instruct the AI to suggest them.
4. Provide an optional strict instruction for the extraction process (e.g., "Extract only student names and grades").
5. Click "Generate Dataset" to initiate the ETL process.
6. Navigate to the Dashboard tab, select your generated dataset, and click "Show Analysis" to view interactive charts, insights, and chat with your data.

---
Developed for the open-source community.
