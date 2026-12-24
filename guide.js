import { btn, icons, modal, row } from "./ui.js";

export function openGuide() {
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
    </div>`;
  modal.setAttribute("aria-labelledby", "guide-title");
  modal.addEventListener(
    "close",
    () => modal.removeAttribute("aria-labelledby"),
    { once: true },
  );
  icons();
  modal.showModal();
}
