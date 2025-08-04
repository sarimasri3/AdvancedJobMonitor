# Advanced Job Monitor Dashboard

## Overview

The **Advanced Job Monitor Dashboard** is a comprehensive backend service and visualization tool designed to concurrently launch, monitor, and analyze jobs written in C++ and managed via a Node.js backend. It provides in-depth insights through creative metrics and intuitive visualizations, allowing users to track job statuses, performance metrics, and historical patterns in real-time.

---

## Features

### Backend Service

- **Job Management**: Launch concurrent native C++ jobs with simulated success, failure, and retry mechanisms.
- **Lifecycle Tracking**: Monitor jobs through multiple states including running, completed, retried, failed, and retry-failed.
- **RESTful API**: Simple endpoints to start jobs, list job details, fetch comprehensive statistics, and manage jobs dynamically.
- **Real-Time Metrics**: Compute creative metrics:
  - **Job Burstiness**: Measures the temporal clustering of job submissions.
  - **Argument Diversity**: Assesses uniqueness and diversity of command-line arguments.
  - **Success Stability**: Tracks consistency in job success rates over time.
  - **Job Complexity**: Analyzes complexity based on arguments count and diversity.
  - **Execution Momentum**: Detects trends in job execution durations (improving, stable, degrading).
  - **Retry Patterns**: Categorizes jobs based on retry frequencies (rare, occasional, frequent).
  - **Resource Signature**: Evaluates resource usage based on job duration and argument complexity.

### Frontend Dashboard

- **Real-Time Visualization**: Live-updating dashboard with dynamic KPI metrics, charts, and detailed job status tables.
- **Interactive UI**: Search, filter, and sort jobs by various criteria including job ID, name, status, arguments, and execution duration.
- **Metrics Visualization**: Advanced metrics displayed through intuitive charts for rapid analysis and decision-making.
- **Theme Toggling**: Support for dark/light modes for enhanced user experience.
- **Demo Mode**: Interactive demo mode initiated directly from the UI for quick demonstrations and testing.

---

## Project Structure

```
AdvancedJobMonitor/
├── public/
│   └── dashboard.html
├── scripts/
│   ├── demo.js
│   └── build-worker.mjs
├── src/
│   ├── api/
│   │   └── jobRoutes.ts
│   ├── core/
│   │   ├── jobManager.ts
│   │   └── statsEngine.ts
│   ├── utils/
│   │   └── logger.ts
│   └── server.ts
│   ├── types.ts
│   └── config.ts
├── test/
│   ├── api.integration.test.ts
│   ├── jobManager.test.ts
│   └── statsEngine.test.ts
├── workers/
│   └── worker.cpp
│   └── worker.exe
├── openapi.json
├── package.json
├── jest.config.json
└── tsconfig.json
```

---

## Installation

### Prerequisites

- **Node.js** (version 18 or higher recommended)
- **C++ compiler**:
  - Windows: Visual Studio Build Tools or MinGW
  - macOS/Linux: g++

### Setup Instructions

Clone the repository and install dependencies:

```bash
git clone https://github.com/sarimasri3/AdvancedJobMonitor.git
cd AdvancedJobMonitor
npm install
```

### Build the Native Worker

```bash
npm run build:worker
```

### Start the Server

```bash
npm start
```

### Run Tests

Execute the full test suite:

```bash
npm test
```

---

## Usage

### Accessing the Dashboard

Navigate to the dashboard at [http://localhost:3000/dashboard.html](http://localhost:3000/dashboard.html)

### Accessing the API using swagger

Navigate to the dashboard at [http://localhost:3000/dashboard.html](http://localhost:3000/api-docs/)

### Using the REST API

- Launch a new job:

```bash
POST /jobs
{
  "name": "example-job",
  "args": ["--example", "value"]
}
```

- Fetch jobs list:

```bash
GET /jobs
```

- Fetch statistics:

```bash
GET /stats
```

### Run Demo Mode

Use the "Run Demo" button available directly on the dashboard to populate test data instantly.

---

## Metrics Explanation

- **Job Burstiness**:

  - **Sparse**: Jobs are infrequent and spread out.
  - **Bursty**: Jobs occur frequently in short intervals.

- **Argument Diversity**:

  - **Low**: Few unique arguments.
  - **Moderate**: Moderate range of unique arguments.
  - **High**: Highly diverse arguments across jobs.

- **Success Stability**:

  - **Stable**: High success rate (above 80%).
  - **Flaky**: Moderate success rate (50-80%).
  - **Unstable**: Low success rate (below 50%).

- **Job Complexity**:

  - **Simple**: Few arguments.
  - **Moderate**: Moderate number of arguments.
  - **Complex**: Many or highly varied arguments.

- **Execution Momentum**:

  - **Improving**: Job durations decreasing over time.
  - **Stable**: Job durations consistent.
  - **Degrading**: Job durations increasing over time.

- **Retry Patterns**:

  - **Rare**: Low retry frequency.
  - **Occasional**: Moderate retry frequency.
  - **Frequent**: High retry frequency.

- **Resource Signature**:

  - **Light**: Short durations, few resources.
  - **Medium**: Moderate duration and resources.
  - **Heavy**: Long durations, high resource usage.

---


## Contact

- **Sari Masri** – [sarimasri3@gmail.com](mailto\:sarimasri3@gmail.com)
