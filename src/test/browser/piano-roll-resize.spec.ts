import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 1360, height: 900 } });

for (const trackCount of [1, 12]) {
  test(`piano roll follows the resize edge with ${trackCount} timeline tracks`, async ({ page }) => {
    await page.goto('/kgstudio/');
    await page.locator('.bar-number-cell').first().waitFor();

    await page.evaluate(async trackCount => {
      const load = (path: string) => import(`/kgstudio/src/${path}`);
      const { KGCore } = await load('core/KGCore.ts');
      const { KGProject } = await load('core/KGProject.ts');
      const { KGMidiTrack } = await load('core/track/KGMidiTrack.ts');
      const { KGMidiRegion } = await load('core/region/KGMidiRegion.ts');
      const { useProjectStore } = await load('stores/projectStore.ts');

      const project = new KGProject('Piano roll resize test', 16);
      const tracks = Array.from({ length: trackCount }, (_, index) => (
        new KGMidiTrack(`Track ${index + 1}`, index + 1, 'acoustic_grand_piano')
      ));
      const region = new KGMidiRegion('resize-region', '1', 0, 'Melody', 0, 3840);
      tracks[0].setRegions([region]);
      project.setTracks(tracks);
      KGCore.instance().setCurrentProject(project);
      useProjectStore.getState().refreshProjectState();
      useProjectStore.getState().setPianoRollHeight(350);
      useProjectStore.getState().openMidiPianoRoll(region.getId());
    }, trackCount);

    const panel = page.locator('.piano-roll-panel');
    const edge = page.locator('.piano-roll-resize-edge');
    const timeline = page.locator('.main-content-wrapper');
    await expect(edge).toBeVisible();

    for (const deltaY of [-100, 60, -40]) {
      await edge.hover();
      const before = (await panel.boundingBox())!;
      const edgeBefore = (await edge.boundingBox())!;
      const x = edgeBefore.x + edgeBefore.width / 2;
      const y = edgeBefore.y + edgeBefore.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y + deltaY, { steps: 5 });

      await expect.poll(async () => (await panel.boundingBox())!.height)
        .toBeCloseTo(before.height - deltaY, 0);
      expect((await edge.boundingBox())!.y).toBeCloseTo(edgeBefore.y + deltaY, 0);
      expect((await timeline.boundingBox())!.height).toBeGreaterThanOrEqual(200);
      await page.mouse.up();
    }

    // Both panes retain their minimum height when dragging past either limit.
    const bounds = (await edge.boundingBox())!;
    const x = bounds.x + bounds.width / 2;
    await page.mouse.move(x, bounds.y + bounds.height / 2);
    await page.mouse.down();
    await page.mouse.move(x, 0, { steps: 5 });
    await expect.poll(async () => (await timeline.boundingBox())!.height).toBeCloseTo(200, 0);
    await page.mouse.move(x, 899, { steps: 5 });
    await expect.poll(async () => (await panel.boundingBox())!.height).toBeCloseTo(200, 0);
    await page.mouse.up();

    const heightAfterRelease = (await panel.boundingBox())!.height;
    await page.mouse.move(x, 400);
    expect((await panel.boundingBox())!.height).toBeCloseTo(heightAfterRelease, 0);
  });
}
