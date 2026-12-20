/*
 * ─────────────────────────────────────────────────────────────
 *  YOUR DATA — the only file you need to edit.
 *  Every number, chart and table on the page is computed from it.
 * ─────────────────────────────────────────────────────────────
 *
 *  Dates are "YYYY-MM" (or "YYYY" when you only know the year).
 *  end: null means ongoing. expectedEnd sets a planned finish.
 */
window.PROFILE = {
  name: "João Sirgado",
  role: "Data Analyst & Analytics Engineer",
  tagline: "Data analyst and analytics engineer with a psychology background, growing into data science.",
  location: "Lisbon, Portugal",
  updated: "2026-12",

  about: [
    "Data analyst and analytics engineer at BNP Paribas CIB, where I build automated workforce reporting (headcount, turnover and forecasts) in Python and SQL.",
    "I came to data from psychology, where I learned to measure things carefully and question the numbers. I'm now doing a postgraduate in data science to add machine learning and big-data tools to my work.",
  ],
  languages: "Portuguese (native) · English (fluent) · Spanish (basic)",
  outside: "Olympic weightlifting, CrossFit, long-distance running, building computers",

  heading: {
    target: "Data scientist",
    interests: ["Machine learning", "Forecasting", "Analytics engineering", "People & workforce data"],
    now: [
      "Analytics engineering at work: SQL models and automated reporting",
      "Postgrad: machine learning and big data (Databricks, PySpark)",
    ],
    next: "Postgraduate completion, Jun 2027",
  },

  // Assembled in the browser so the address isn't sitting in the page for scrapers.
  email: { user: "joaosirgado.work", domain: "outlook.com" },
  links: [
    { label: "LinkedIn", url: "https://www.linkedin.com/in/joao-sirgado/" },
    { label: "GitHub", url: "https://github.com/whatifjay" },
    { label: "CV (PDF)", url: "cv.pdf" }, // export a version without your phone number to site/cv.pdf
  ],

  // Filter buttons, in a fixed order: each keeps its colour everywhere. Max 4.
  categories: ["Analysis & statistics", "Programming", "Data platforms", "BI & reporting"],

  // Toolkit: first use → today. where = Work / Study / Research.
  tools: [
    { name: "Excel", category: "Analysis & statistics", since: "2021", where: ["Study", "Work"] },
    { name: "JASP", category: "Analysis & statistics", since: "2023", where: ["Research"] },
    { name: "Python", category: "Programming", since: "2025-06", where: ["Work", "Study"] },
    { name: "SQL", category: "Programming", since: "2026-02", where: ["Study", "Work"] },
    { name: "pandas", category: "Programming", since: "2026-05", where: ["Work"] },
    { name: "Databricks", category: "Data platforms", since: "2026-02", where: ["Study"] },
    { name: "PySpark", category: "Data platforms", since: "2026-02", where: ["Study"] },
    { name: "AWS Athena", category: "Data platforms", since: "2026-02", where: ["Study"] },
    { name: "DuckDB", category: "Data platforms", since: "2026-02", where: ["Study"] },
    { name: "Power BI", category: "BI & reporting", since: "2026-05", where: ["Work"] },
  ],

  experience: [
    {
      employer: "BNP Paribas CIB",
      location: "Lisbon, PT",
      roles: [
        {
          title: "Data Analyst & Analytics Engineer",
          team: "Cost Office",
          type: "Permanent",
          start: "2026-12",
          end: null,
          highlights: [],
        },
        {
          title: "Cost Office Data Analyst – Intern",
          type: "Internship",
          start: "2026-05",
          end: "2026-11",
          highlights: [
            "Developed and automated a monthly workforce report covering hiring, turnover and externalisation rate for local senior management.",
            "Produced recurring headcount forecast reports across all regions (EMEA, APAC, AMER), supporting workforce planning decisions.",
            "Translated management requests into report changes and code updates.",
            "Built Python tools to identify, flag and report data quality issues across several internal data sources.",
            "Migrated legacy Python scripts and reporting tools to a newer Python version, refactoring code and upgrading deprecated dependencies.",
          ],
        },
        {
          title: "Attract and Retain – Curricular Internship",
          type: "Internship",
          start: "2026-01",
          end: "2026-03",
          highlights: [
            "Built a preference-based team allocation tool in Python for student events.",
            "Automated catering orders, reducing manual effort.",
            "Acted as liaison between the department and external stakeholders.",
          ],
        },
        {
          title: "Attract and Retain – Summer Intern",
          type: "Internship",
          start: "2025-06",
          end: "2025-08",
          highlights: [
            "Developed a university course database to support decisions on junior talent profiles.",
            "Created a centralised resource for leadership, streamlining access to information.",
          ],
        },
      ],
    },
    {
      employer: "Freelance",
      location: "Remote",
      roles: [
        {
          title: "Data Annotator",
          type: "Freelance",
          start: "2024-11",
          end: "2025-02",
          highlights: [
            "Labelled data to a high standard for training machine-learning models, contributing to the improvement of AI systems.",
          ],
        },
      ],
    },
  ],

  education: [
    {
      title: "Postgraduate in Enterprise Data Science & Analytics",
      org: "NOVA IMS",
      kind: "Postgraduate",
      start: "2026-02",
      end: null,
      expectedEnd: "2027-06",
    },
    {
      title: "Master's programme, Social & Organizational Psychology",
      org: "ISCTE – University Institute of Lisbon",
      kind: "Master's",
      start: "2024-09",
      end: "2025-06",
      note: "Curricular part completed",
      research: [
        {
          title: "Ain't that contradicting?: Paradoxical leadership and work engagement — the mediating role of organizational cynicism",
          authors: "Sirgado, J., et al.",
          venue: "Poster, XX PhD Meeting, Lisbon",
          year: 2025,
        },
      ],
    },
    {
      title: "BSc Psychology",
      org: "Universidade Lusófona",
      kind: "Bachelor's",
      start: "2018-09",
      end: "2024-01",
    },
  ],

  // url: public certificate link. Omit start when you only know the completion month.
  certificates: [
    {
      title: "Prompt Engineering for ChatGPT",
      org: "Vanderbilt University",
      end: "2025-02",
      url: "https://www.coursera.org/account/accomplishments/verify/RO8J8LDUPIEA",
    },
    {
      title: "Generative AI for Data Analysts Specialization",
      org: "IBM",
      start: "2024-09",
      end: "2024-10",
      url: "https://www.coursera.org/account/accomplishments/specialization/KZF8NKMP6TRJ",
    },
    {
      title: "Google Data Analytics Specialization",
      org: "Google",
      start: "2023-06",
      end: "2023-08",
      url: "https://www.coursera.org/account/accomplishments/specialization/certificate/LQGZCTUQTQZ4",
    },
  ],

  // Status: Planned → Building → Shipped. Public data only. Add url once there's a repo.
  projects: [
    {
      title: "Employee attrition model",
      status: "Planned",
      goal: "Predict which employees are likely to leave, and explain the drivers behind each prediction.",
      dataset: "IBM HR Analytics Employee Attrition (public, synthetic)",
      techniques: ["Logistic regression", "Gradient boosting", "SHAP explanations", "Class imbalance"],
      tools: ["Python", "pandas", "scikit-learn"],
      url: "",
    },
    {
      title: "Workforce forecasting",
      status: "Planned",
      goal: "Forecast employment by sector in Portugal and compare classical and machine-learning methods.",
      dataset: "Eurostat / INE Portugal employment time series",
      techniques: ["Time-series decomposition", "SARIMA", "Gradient-boosted forecasting", "Backtesting"],
      tools: ["Python", "pandas", "statsmodels"],
      url: "",
    },
    {
      title: "Analytics engineering pipeline",
      status: "Planned",
      goal: "Model a large open dataset into tested, documented tables that feed a dashboard.",
      dataset: "NYC TLC taxi trips (public), loaded into DuckDB",
      techniques: ["Dimensional modelling", "Data tests", "Documentation", "CI"],
      tools: ["SQL", "DuckDB", "dbt", "Power BI"],
      url: "",
    },
  ],
};
