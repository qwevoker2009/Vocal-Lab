const { requireAdmin } = require("../../lib/admin-auth");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Метод не поддерживается." });
  const session = requireAdmin(req, res);
  if (!session) return;

  const headers = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "BOYBAND-AI-Private-Workspace"
  };

  try {
    const [commitResponse, runsResponse, prResponse] = await Promise.all([
      fetch("https://api.github.com/repos/qwevoker2009/Vocal-Lab/commits/main", { headers }),
      fetch("https://api.github.com/repos/qwevoker2009/Vocal-Lab/actions/runs?branch=main&per_page=5", { headers }),
      fetch("https://api.github.com/repos/qwevoker2009/Vocal-Lab/pulls?state=open&per_page=5", { headers })
    ]);
    if (!commitResponse.ok) throw new Error("Не удалось прочитать последнюю версию проекта на GitHub.");

    const commit = await commitResponse.json();
    const runsData = runsResponse.ok ? await runsResponse.json() : { workflow_runs: [] };
    const prs = prResponse.ok ? await prResponse.json() : [];
    const runs = (runsData.workflow_runs || []).map(run => ({
      name: run.name, title: run.display_title, status: run.status,
      conclusion: run.conclusion, url: run.html_url, createdAt: run.created_at
    }));
    const openChanges = Array.isArray(prs) ? prs.map(pr => ({
      title: pr.title, number: pr.number, url: pr.html_url,
      draft: pr.draft, branch: pr.head && pr.head.ref
    })) : [];

    return res.status(200).json({
      project: "BOYBAND LAB",
      branch: "main",
      latestCommit: {
        message: commit.commit && commit.commit.message,
        sha: commit.sha,
        date: commit.commit && commit.commit.author && commit.commit.author.date,
        url: commit.html_url
      },
      checks: runs,
      openChanges,
      ai: {
        connected: Boolean(process.env.OPENAI_API_KEY),
        message: process.env.OPENAI_API_KEY
          ? "AI API-ключ найден на сервере. Рабочий чат и аудит проекта доступны после входа."
          : "Добавь OPENAI_API_KEY в переменные окружения Vercel, чтобы включить чат и анализ исходников."
      }
    });
  } catch (error) {
    return res.status(502).json({ error: error.message || "Не удалось загрузить состояние проекта." });
  }
};
