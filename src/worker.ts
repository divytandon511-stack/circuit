import { simulate } from "./engine";
self.onmessage = (e) => {
  try {
    self.postMessage({ result: simulate(e.data) });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
