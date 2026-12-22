// A local copy can unblock the first render. Only a durable write allows
// the HTML cache to publish a link that must work at every location.
export function publishPack(stage: () => Promise<unknown>, save: () => Promise<unknown>) {
  const durable = save().then(
    () => true,
    () => false,
  );
  const nearby = stage().then(
    () => true,
    () => false,
  );
  const available = Promise.race([nearby, durable]).then(
    async (ok) => ok || (await nearby) || (await durable),
  );
  return { available, durable, nearby };
}

// A second connection can reach another colo before the R2 write completes.
export async function fetchPublished(
  url: string,
  publishing: boolean,
  get = fetch,
  pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
) {
  let response = await get(url);
  if (publishing) {
    for (const delay of [150, 450, 1200, 2400]) {
      if (response.status !== 404) break;
      await response.body?.cancel();
      await pause(delay);
      response = await get(url);
    }
  }
  return response;
}
