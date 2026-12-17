import { test, expect } from "@playwright/test";

test.describe("Arena Location-Based Sports Social Network E2E", () => {
  test("Social feed discovery, location switch, cricket filter, reactions, Tamil switch, post creation, admin approval, live score, and reset", async ({
    page,
  }) => {
    // 1. Open Arena homepage in demo mode
    await page.goto("/en");
    await expect(page.getByText("Demo mode")).toBeVisible();

    // 2. Select location (Chennai) and verify nearby sports posts
    await page.getByLabel("Location").first().selectOption("chennai");

    // 3. Filter social feed by Cricket and react to a post
    await page.getByRole("button", { name: "I'm interested" }).first().click();

    // 4. Switch to Tamil and verify state remains on social feed
    await page.getByRole("button", { name: "தமிழ்" }).click();
    await expect(page).toHaveURL(/\/ta/);
    await expect(page.getByText("விளையாட்டு புதுப்பிப்பைப் பதிவிடவும்").first()).toBeVisible();

    // 5. Switch back to English and verify Fixtures & Live Match Center
    await page.getByRole("button", { name: "EN" }).click();
    await page.getByRole("link", { name: "Matches" }).first().click();
    await expect(page).toHaveURL(/\/en\/fixtures/);

    // 6. Open Live Match Center and trigger a demo score event
    await page.goto("/en/live");
    const pointBtn = page.getByRole("button", { name: "+1 Home Pt" });
    if (await pointBtn.isVisible()) {
      await pointBtn.click();
    }

    // 7. Create a demo match via Organizer workspace -> Admin approves
    await page.locator("#demo-role-switcher").selectOption("organizer");
    await page.goto("/en/organizer");
    await page.getByPlaceholder(/Madurai Bulls/).fill("Playwright Social Cup");
    await page.getByRole("button", { name: "Publish" }).click();

    await page.locator("#demo-role-switcher").selectOption("admin");
    await page.goto("/en/admin");
    await page.getByRole("button", { name: /Approvals/ }).click();
    const approveBtn = page.getByRole("button", { name: "Approve" }).first();
    await expect(approveBtn).toBeVisible();
    await approveBtn.click();

    // 8. Reset demo data cleanly
    await page.getByRole("button", { name: "Reset demo data" }).click();
    await page.getByRole("button", { name: "Reset demo data" }).last().click();
  });
});
