import useSWR from "swr";

interface DocData {
  content: string;
  sha: string;
}

const fetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) return r.json().then((e) => Promise.reject(e));
    return r.json();
  });

export function useGitHubDoc(repo: string, path: string, ref = "HEAD") {
  const params = new URLSearchParams({ repo, path, ref });
  const { data, error, isLoading } = useSWR<DocData>(
    repo && path ? `/api/documents?${params}` : null,
    fetcher,
    { revalidateOnFocus: false }
  );

  return {
    content: data?.content ?? null,
    sha: data?.sha ?? null,
    isLoading,
    error: error?.error ?? null,
  };
}
