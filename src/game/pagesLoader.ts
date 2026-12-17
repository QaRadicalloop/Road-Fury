import { set } from "./store";

// The timer measures time since the last bytes, not total time online.
export function pagesLoader(total: number) {
  const files: Record<string, string> = JSON.parse(
    document.getElementById("startup-files")?.textContent || "{}",
  );
  const fractions = new Map<string, number>();
  let last = -1;
  function update(path: string, value: number) {
    fractions.set(path, value);
    const progress = Math.min(
      99,
      Math.floor(
        ([...fractions.values()].reduce((a, b) => a + b, 0) * 100) / total,
      ),
    );
    if (progress > last) {
      last = progress;
      set({ progress });
    }
  }
  return async function fetchFile(path: string, background = false) {
    const model = path.endsWith(".glb");
    const packed =
      model && !!files[path] && typeof DecompressionStream !== "undefined";
    for (let attempt = 0; ; attempt++) {
      const controller = new AbortController();
      let timer: number;
      const arm = () => {
        clearTimeout(timer);
        timer = window.setTimeout(() => controller.abort(), 30000);
      };
      arm();
      try {
        const compressed = packed && attempt < 2;
        const target = (model && !compressed ? path : files[path]) || path;
        const response = await fetch(import.meta.env.BASE_URL + target, {
          cache: attempt
            ? "reload"
            : target !== path
              ? "force-cache"
              : "default",
          signal: controller.signal,
        });
        if (!response.ok || !response.body)
          throw Error("HTTP " + response.status);
        const reader = response.body.getReader(),
          length = Number(response.headers.get("content-length"));
        const parts: Uint8Array<ArrayBuffer>[] = [];
        let loaded = 0;
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          arm();
          loaded += value.length;
          parts.push(new Uint8Array(value));
          if (!background && length)
            update(path, Math.min(0.99, loaded / length));
        }
        if (!loaded) throw Error("Empty response");
        const raw = new Blob(parts, {
          type: response.headers.get("content-type") ?? "",
        });
        const result = compressed
          ? await new Response(
              raw.stream().pipeThrough(new DecompressionStream("gzip")),
            ).blob()
          : raw;
        if (!background) update(path, 1);
        return result;
      } catch {
        if (attempt >= 2)
          throw Error(
            "Could not download " +
              path.split("/").pop() +
              ". Check your connection and reload.",
          );
        await new Promise((resolve) =>
          setTimeout(resolve, 1000 * (attempt + 1)),
        );
      } finally {
        clearTimeout(timer!);
      }
    }
  };
}

export async function runQueue(
  tasks: Array<() => Promise<unknown>>,
  limit: number,
) {
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, tasks.length) }, async () => {
      while (cursor < tasks.length) await tasks[cursor++]();
    }),
  );
}
