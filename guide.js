import { btn, icons, modal, row } from "./ui.js";

function showGuideDialog() {
  if (modal.open) return;
  modal.setAttribute("aria-labelledby", "guide-title");
  modal.addEventListener(
    "close",
    () => {
      if (!modal.open) modal.removeAttribute("aria-labelledby");
    },
    { once: true },
  );
  modal.showModal();
}

export function openGuide(replayTour) {
  modal.innerHTML =
    row(
      '<h2 id="guide-title">Solo Tome guide</h2>',
      btn("cancel", "", "x", "ghost", "Close guide"),
    ) +
    `<div class="guide">
      <details open>
        <summary>Start a playthrough</summary>
        <p>If you have no active playthrough, <strong>Home</strong> shows your available adventures. Choose <strong>New playthrough</strong> on the adventure you want to play. If your library is empty, choose <strong>Import PDF</strong> on Home to add a solo adventure PDF from your own library.</p>
        <p>Pick a reusable character or set one up when you begin. You can enter stats by hand or import a D&amp;D Beyond character PDF.</p>
      </details>
      <details>
        <summary>Read and navigate</summary>
        <p>Tap links in the PDF to follow the story. Tap Back to revisit the previous passage. At a page edge, a fresh vertical swipe turns the page. Swipe sideways to switch between the adventure and your sheet, or use the toolbar buttons.</p>
        <p>Pinch on the PDF to zoom. Release near Fit Page or Fit Width to snap into place. On iPad, Expand reader hides the top toolbar. Tap the inward arrows beside Dice to bring it back.</p>
        <p>Use the bookmark button to name a page you want to revisit. Find saved bookmarks in <strong>Journal</strong>.</p>
      </details>
      <details>
        <summary>Update your character and take rests</summary>
        <p>Open <strong>Character</strong> and tap the cog to edit this run. To level up, replace the PDF, review the imported stats and tap Save. Inventory stays as it is. Update custom resources such as Ki points manually in <strong>Inventory</strong>.</p>
        <p>Tap the campfire to preview a short or long rest. A long rest also recovers resources set to Short rest. Uncheck anything you want to leave unchanged.</p>
      </details>
      <details>
        <summary>Roll dice</summary>
        <p>Tap a die repeatedly to build a roll such as 3d6. Set the modifier and tap <strong>Roll</strong>. With a single d20 selected, you can choose Advantage or Disadvantage. Reset returns to one d20.</p>
      </details>
      <details>
        <summary>Sync and install</summary>
        <p>Wait for <strong>Synced</strong>, then sign in with the same account on another device. Tap <strong>Refresh</strong> to check for newer progress. If you’re asked to choose a save, the selected library replaces the other version.</p>
        <p>On iPhone or iPad, open Solo Tome in Safari and choose <strong>Share → Add to Home Screen</strong>. If a reset email is missing, check Junk Email for a message titled “Reset Your Password - Solo Tome”.</p>
      </details>
    </div>` +
    (replayTour
      ? '<button type="button" class="guide-tour">Replay reader tour</button>'
      : "");
  if (replayTour) modal.querySelector(".guide-tour").onclick = replayTour;
  icons();
  showGuideDialog();
}

const tourSteps = [
  {
    title: "Move through the adventure",
    text: "Tap links on the page to follow the story. Use Back to return to the previous passage, the arrows to turn pages, or the page number to jump. The Library button takes you back to Home.",
    controls: ["back", "prev", "next", "goto", "home"],
  },
  {
    title: "Adjust your view",
    text: "Pinch or use the plus and minus buttons to zoom. Tap Sheet to switch to your character PDF or set up your character. Use Expand reader for more room.",
    controls: ["in", "out", "switch", "full"],
  },
  {
    title: "Check your character and roll dice",
    text: "Tap your HP to open Character. Use Inventory for items and supplies, or tap Dice to make a roll.",
    controls: ["tray:0", "tray:1", "tray:3"],
  },
  {
    title: "Save a place to return to",
    text: "Tap the bookmark icon to save this page. Open Journal to find your bookmarks and notes. You can replay this tour from the question mark.",
    controls: ["bookmark", "tray:2", "help"],
  },
];
let offeredTour = false;

export function openReaderTour(accountId, replay = false) {
  const key = "tome-reader-tour:" + accountId;
  if (!replay && (offeredTour || localStorage.getItem(key))) return;
  offeredTour = true;

  const reader = document.querySelector(".reader");
  const controls = [...reader.querySelectorAll("button[data-act]")];
  modal.innerHTML =
    row('<h2 id="guide-title">Reader tour</h2>') +
    `<div id="tour-content">
      <p id="tour-progress"></p>
      <h3 tabindex="-1" aria-describedby="tour-progress tour-description"></h3>
      <p id="tour-description"></p>
    </div>
    <label><input type="checkbox"> Don’t show this again</label>
    <div class="library-actions">
      <button type="button" class="ghost" id="tour-skip">Skip</button>
      <button type="button" id="tour-back">Back</button>
      <button type="button" class="primary" id="tour-next">Next</button>
    </div>`;

  const heading = modal.querySelector("h3");
  const progress = modal.querySelector("#tour-progress");
  const description = modal.querySelector("#tour-description");
  const suppress = modal.querySelector('input[type="checkbox"]');
  const back = modal.querySelector("#tour-back");
  const next = modal.querySelector("#tour-next");
  let index = 0;
  const showStep = () => {
    const step = tourSteps[index];
    progress.textContent = "Step " + (index + 1) + " of " + tourSteps.length;
    heading.textContent = step.title;
    description.textContent = step.text;
    back.disabled = index === 0;
    next.textContent = index === tourSteps.length - 1 ? "Done" : "Next";
    for (const button of controls)
      button.classList.toggle(
        "tour-highlight",
        step.controls.includes(button.dataset.act),
      );
    heading.focus();
  };
  modal.querySelector("#tour-skip").onclick = () => modal.close();
  back.onclick = () => {
    index--;
    showStep();
  };
  next.onclick = () => {
    if (index === tourSteps.length - 1) {
      suppress.checked = true;
      modal.close();
    } else {
      index++;
      showStep();
    }
  };
  modal.classList.add("reader-tour");
  modal.addEventListener("close", function closeTour() {
    // The character setup can queue a close event before the tour opens.
    if (modal.open) return;
    modal.removeEventListener("close", closeTour);
    modal.classList.remove("reader-tour");
    for (const button of controls) button.classList.remove("tour-highlight");
    reader.querySelector(".guide-button")?.focus({ preventScroll: true });
    if (suppress.checked) localStorage.setItem(key, "1");
  });
  showGuideDialog();
  showStep();
}
