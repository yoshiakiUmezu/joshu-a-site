// A tab remembers only references to the local server's immutable drafts, form
// fields and unapplied changes. Never put HTML, an API key or a login here.
const key = "joshu-a-studio";
function read() {
  try { return JSON.parse(sessionStorage.getItem(key)); }
  catch { return null; }
}
export const session = read() || { projects: [] };
export const active = () => session.projects[0];
export const version = (project = active()) => project?.versions[project.index];
const capacity = 12;

export function needsSave(project) {
  const entry = version(project);
  return Boolean(project.pending || (!entry.saved && (entry.edited || project.kind === "AI生成")));
}

export function persist() {
  try {
    sessionStorage.setItem(key, JSON.stringify(session));
    return true;
  } catch {
    // Don't pretend an older snapshot is the latest draft.
    try { sessionStorage.removeItem(key); } catch {}
    return false;
  }
}

function retained(project) {
  // Browsing untouched examples should not push real work out of the list.
  return session.projects.filter(p => p !== project &&
    (p.kind !== "作例" || p.versions.length > 1 || p.pending || p.revision || version(p).offerId));
}

export function atRisk() {
  const oldest = retained()[capacity - 1];
  return oldest && (needsSave(oldest) || oldest.revision?.trim()) ? oldest : null;
}

export function selectProject(project) {
  session.projects = [project, ...retained(project)].slice(0, capacity);
}

export function recordVersion(site, kind, sample) {
  if (kind) selectProject({ kind, index: -1, versions: [] });
  const project = active();
  project.versions.splice(project.index + 1);
  project.versions.push({ draftId:site.draftId, name:site.brief.name, choice:site.choice, sample, edited:!kind });
  if (project.versions.length > 21) project.versions.shift();
  project.index = project.versions.length - 1;
  project.time = Date.now();
  delete project.pending;
}
