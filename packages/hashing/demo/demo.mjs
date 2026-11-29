import { hashImageFileInBrowser } from "../src/index.mjs";

const input = document.getElementById("fileInput");
const output = document.getElementById("output");

input.addEventListener("change", async () => {
  const file = input.files?.[0];
  if (!file) return;
  output.textContent = "Hashing locally in Web Worker...";
  try {
    const result = await hashImageFileInBrowser(file);
    output.textContent = JSON.stringify(result, null, 2);
  } catch (err) {
    output.textContent = `Rejected / Error: ${err instanceof Error ? err.message : String(err)}`;
  } finally {
    input.value = "";
  }
});
