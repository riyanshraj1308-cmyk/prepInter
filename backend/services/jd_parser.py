import re
import httpx
from bs4 import BeautifulSoup

async def fetch_jd_from_url(url: str) -> str:
    """Fetch and extract text from a job posting URL."""
    async with httpx.AsyncClient(timeout=15, follow_redirects=True) as client:
        headers = {"User-Agent": "Mozilla/5.0 (compatible; PrepPilot/1.0)"}
        resp = await client.get(url, headers=headers)
        resp.raise_for_status()
        soup = BeautifulSoup(resp.text, "html.parser")
        # Remove scripts, styles, nav, footer
        for tag in soup(["script", "style", "nav", "footer", "header"]):
            tag.decompose()
        text = soup.get_text(separator="\n")
        # Clean up whitespace
        lines = [l.strip() for l in text.splitlines() if l.strip()]
        return "\n".join(lines[:200])  # Cap at ~200 lines

def extract_job_title(jd_text: str) -> str:
    """Best-effort extract a job title from raw JD text."""
    # Common patterns
    patterns = [
        r"(?:position|role|title|job title)[:\s]+([^\n]+)",
        r"^([A-Z][^\n]{5,60}(?:Engineer|Developer|Manager|Designer|Analyst|Scientist|Lead|Director))",
        r"(?:hiring|looking for)[:\s]+(?:a|an)?\s*([^\n]+)",
    ]
    for pattern in patterns:
        match = re.search(pattern, jd_text, re.IGNORECASE | re.MULTILINE)
        if match:
            return match.group(1).strip()[:80]
    # Fallback: use first non-empty line
    for line in jd_text.splitlines():
        if line.strip() and len(line.strip()) < 80:
            return line.strip()
    return "Software Engineer"
