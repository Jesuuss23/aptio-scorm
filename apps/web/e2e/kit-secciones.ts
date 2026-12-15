// SUP-439 · El kit de marca va por secciones que empiezan cerradas (salvo «Identidad»): se abre la que se va a usar
// desde el índice lateral, como lo hace una persona.
import { expect, type Page } from '@playwright/test';

export async function abrirSeccionKit(page: Page, titulo: string): Promise<void> {
  await page.getByRole('navigation', { name: 'Secciones del kit' }).getByRole('link', { name: titulo }).click();
  await expect(page.getByRole('button', { name: titulo, expanded: true })).toBeVisible();
}
