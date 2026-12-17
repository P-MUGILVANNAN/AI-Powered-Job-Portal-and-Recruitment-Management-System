import re
from typing import Tuple

# Canonical skill taxonomy with aliases for duplicate skill normalization
TECHNICAL_SKILL_TAXONOMY: dict[str, list[str]] = {
    "Python": ["python", "python3", "py"],
    "JavaScript": ["javascript", "js", "ecmascript", "es6"],
    "TypeScript": ["typescript", "ts"],
    "React": ["react", "reactjs", "react.js"],
    "Next.js": ["nextjs", "next.js"],
    "Angular": ["angular", "angularjs"],
    "Vue.js": ["vue", "vuejs", "vue.js"],
    "Node.js": ["node", "nodejs", "node.js"],
    "Express.js": ["express", "expressjs", "express.js"],
    "FastAPI": ["fastapi"],
    "Django": ["django"],
    "Flask": ["flask"],
    "Java": ["java"],
    "Spring Boot": ["spring boot", "springboot", "spring"],
    "C#": ["c#", "csharp"],
    ".NET": [".net", "dotnet", "asp.net"],
    "C++": ["c++", "cpp"],
    "Go": ["golang", "go"],
    "Rust": ["rust"],
    "SQL": ["sql"],
    "PostgreSQL": ["postgresql", "postgres"],
    "MySQL": ["mysql"],
    "MongoDB": ["mongodb", "mongo"],
    "Redis": ["redis"],
    "GraphQL": ["graphql"],
    "REST API": ["rest api", "restful", "rest apis", "restful api"],
    "HTML": ["html", "html5"],
    "CSS": ["css", "css3"],
    "Tailwind CSS": ["tailwind", "tailwindcss", "tailwind css"],
    "Docker": ["docker", "containerization"],
    "Kubernetes": ["kubernetes", "k8s"],
    "AWS": ["aws", "amazon web services"],
    "Azure": ["azure", "microsoft azure"],
    "Google Cloud": ["gcp", "google cloud", "google cloud platform"],
    "CI/CD": ["ci/cd", "cicd", "github actions", "jenkins", "gitlab ci"],
    "Git": ["git", "github", "gitlab"],
    "Linux": ["linux", "ubuntu"],
    "Machine Learning": ["machine learning", "ml"],
    "Deep Learning": ["deep learning", "dl"],
    "Natural Language Processing": ["nlp", "natural language processing"],
    "Scikit-learn": ["scikit-learn", "sklearn"],
    "TensorFlow": ["tensorflow", "tf"],
    "PyTorch": ["pytorch"],
    "Pandas": ["pandas"],
    "NumPy": ["numpy"],
    "spaCy": ["spacy"],
    "NLTK": ["nltk"],
    "LangChain": ["langchain"],
    "Data Analysis": ["data analysis", "data analytics"],
    "Power BI": ["power bi", "powerbi"],
    "Tableau": ["tableau"],
    "Excel": ["excel", "microsoft excel"],
    "Figma": ["figma"],
    "UI/UX Design": ["ui/ux", "ux design", "ui design"],
    "Selenium": ["selenium"],
    "Playwright": ["playwright"],
    "Jest": ["jest"],
    "Pytest": ["pytest"],
    "Cybersecurity": ["cybersecurity", "information security", "infosec"],
    "Microservices": ["microservices", "microservice architecture"],
    "Agile": ["agile", "scrum", "kanban"],
    "SEO": ["seo", "search engine optimization"],
    "Digital Marketing": ["digital marketing", "sem", "google ads"],
    "Financial Modeling": ["financial modeling", "valuation"],
    "Accounting": ["accounting", "gaap", "ifrs"],
    "HRIS": ["hris", "workday", "bamboohr"],
    "Talent Acquisition": ["talent acquisition", "recruiting", "recruitment"],
    "CRM": ["crm", "salesforce", "hubspot"],
    "Supply Chain": ["supply chain", "logistics"],
    "Six Sigma": ["six sigma", "lean manufacturing"],
}

SOFT_SKILL_TAXONOMY: dict[str, list[str]] = {
    "Communication": ["communication", "verbal communication", "written communication"],
    "Leadership": ["leadership", "team lead", "mentoring"],
    "Problem Solving": ["problem solving", "problem-solving", "analytical thinking"],
    "Teamwork": ["teamwork", "collaboration", "cross-functional"],
    "Time Management": ["time management", "prioritization"],
    "Adaptability": ["adaptability", "flexibility"],
    "Critical Thinking": ["critical thinking"],
    "Project Management": ["project management", "stakeholder management"],
    "Attention to Detail": ["attention to detail", "detail-oriented"],
    "Presentation Skills": ["presentation", "public speaking"],
}

LEARNING_RESOURCE_CATALOG: dict[str, dict] = {
    "Python": {
        "practiceTopics": ["Data structures", "AsyncIO", "List/Dict comprehensions", "OOP"],
        "projectIdeas": ["Build a CLI task manager", "Create a REST API with FastAPI"],
        "resources": [
            {"title": "Official Python Documentation & Tutorial", "url": "https://docs.python.org/3/tutorial/", "type": "documentation"},
            {"title": "Real Python Tutorials", "url": "https://realpython.com/", "type": "article"},
        ],
    },
    "React": {
        "practiceTopics": ["Hooks & Custom Hooks", "State management", "React Router", "Performance memoization"],
        "projectIdeas": ["Interactive Job Board UI", "Real-time Kanban Board"],
        "resources": [
            {"title": "React Official Docs (react.dev)", "url": "https://react.dev/learn", "type": "documentation"},
        ],
    },
    "TypeScript": {
        "practiceTopics": ["Generics", "Discriminated Unions", "Utility Types", "Zod Integration"],
        "projectIdeas": ["Type-safe API Client", "Form Validation Library"],
        "resources": [
            {"title": "TypeScript Handbook", "url": "https://www.typescriptlang.org/docs/handbook/", "type": "documentation"},
        ],
    },
    "Docker": {
        "practiceTopics": ["Multi-stage builds", "Docker Compose networking", "Volume persistence"],
        "projectIdeas": ["Containerize a 3-tier MERN + FastAPI stack"],
        "resources": [
            {"title": "Docker Get Started Guide", "url": "https://docs.docker.com/get-started/", "type": "documentation"},
        ],
    },
    "Machine Learning": {
        "practiceTopics": ["Feature engineering", "Cross-validation", "Precision/Recall/F1", "Scikit-learn pipelines"],
        "projectIdeas": ["Resume-Job Matching Evaluation Pipeline", "Customer Churn Classifier"],
        "resources": [
            {"title": "Scikit-learn User Guide", "url": "https://scikit-learn.org/stable/user_guide.html", "type": "documentation"},
        ],
    },
}

_ALIAS_TO_CANONICAL_TECH: dict[str, str] = {}
for canonical, aliases in TECHNICAL_SKILL_TAXONOMY.items():
    _ALIAS_TO_CANONICAL_TECH[canonical.lower()] = canonical
    for alias in aliases:
        _ALIAS_TO_CANONICAL_TECH[alias.lower()] = canonical

_ALIAS_TO_CANONICAL_SOFT: dict[str, str] = {}
for canonical, aliases in SOFT_SKILL_TAXONOMY.items():
    _ALIAS_TO_CANONICAL_SOFT[canonical.lower()] = canonical
    for alias in aliases:
        _ALIAS_TO_CANONICAL_SOFT[alias.lower()] = canonical


def normalize_skill(skill: str) -> str:
    s = skill.strip()
    lower = s.lower()
    if lower in _ALIAS_TO_CANONICAL_TECH:
        return _ALIAS_TO_CANONICAL_TECH[lower]
    if lower in _ALIAS_TO_CANONICAL_SOFT:
        return _ALIAS_TO_CANONICAL_SOFT[lower]
    return s


def normalize_skill_list(skills: list[str]) -> list[str]:
    seen = set()
    result = []
    for sk in skills:
        if not sk or not sk.strip():
            continue
        norm = normalize_skill(sk)
        key = norm.lower()
        if key not in seen:
            seen.add(key)
            result.append(norm)
    return result


def extract_skills_from_text(text: str) -> Tuple[list[str], list[str]]:
    if not text:
        return [], []
    lower_text = " " + text.lower() + " "

    found_tech: list[str] = []
    seen_tech = set()
    for alias, canonical in _ALIAS_TO_CANONICAL_TECH.items():
        escaped = re.escape(alias)
        pattern = rf"(?<![a-z0-9]){escaped}(?![a-z0-9])"
        if re.search(pattern, lower_text):
            if canonical not in seen_tech:
                seen_tech.add(canonical)
                found_tech.append(canonical)

    found_soft: list[str] = []
    seen_soft = set()
    for alias, canonical in _ALIAS_TO_CANONICAL_SOFT.items():
        escaped = re.escape(alias)
        pattern = rf"(?<![a-z0-9]){escaped}(?![a-z0-9])"
        if re.search(pattern, lower_text):
            if canonical not in seen_soft:
                seen_soft.add(canonical)
                found_soft.append(canonical)

    return found_tech, found_soft
