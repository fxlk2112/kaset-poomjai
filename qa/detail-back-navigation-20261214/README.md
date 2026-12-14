# Detail Back navigation QA — 2026-12-14

## Finding

- Production, signed-in QA account: plot detail already showed a Back button, but the crop-cycle notebook rendered through `renderCycleNotebook` and had no Back control. The plot Back button was in the page body, so it disappeared while scrolling.
- The project detail and trial workspace already had content Back buttons. No account records were changed during inspection.

## Change

- A Back control in the sticky header now appears on plot and crop-cycle details; the notebook also has a Back button before its title.
- Back restores the previous view and plot tab from the navigation stack. When a cycle detail is opened without an in-memory stack, Back opens its parent plot on the crop-cycle tab. A directly opened plot returns to the plot list.
- The mobile breadcrumb shows the current plot or crop cycle alongside Back. Existing navigation and data are unchanged.

## Validation

- `npm run check`: 869 passed, 0 failed; relay validation 9/9.
- Synthetic local preview at `http://127.0.0.1:4178/?projectPreview=1`: at 390px, tapped plot 1, then its active crop cycle, then Back twice; the view returned through plot 1 to the plot list. The Back controls appeared in both header and page accessibility trees.
- At 320px, the plot detail header Back control remained visible and `document.documentElement.scrollWidth` equaled `clientWidth` (310 CSS px in the browser viewport measurement). Desktop visual readback showed the Back control and plot breadcrumb in the header.
- The preview uses generated sample data and does not access or modify a production account. Production has not been updated for this task.
