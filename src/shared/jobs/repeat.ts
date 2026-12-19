/**
 * Runs a job now and then again after each pause. The pause starts when a run has ended, so runs
 * never overlap. Returns a function that stops the repetition and waits for a run in progress.
 */
export function repeat(job: () => Promise<void>, pauseMs: number): () => Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  let isStopped = false;
  let currentRun: Promise<void>;

  const run = () => {
    currentRun = job().finally(() => {
      if (!isStopped) timer = setTimeout(run, pauseMs);
    });
  };
  run();

  return async () => {
    isStopped = true;
    clearTimeout(timer);
    await currentRun;
  };
}
