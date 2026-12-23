# stale-tab

Move open tabs onto your new release without losing what people were typing.

![Someone types a note about a customer. A new version comes out and a small notice offers a Reload button. They press it, the page comes back as version 2, and the note is still there.](docs/demo.gif)

When you release a new version of a website, the tabs people already have open keep running the old one. If they refresh, whatever they were typing is gone. stale-tab updates the tab and puts the text back:

- **Nobody is looking at the tab:** after five minutes in the background, it reloads by itself.
- **Someone is working in it:** a small notice offers a Reload button.
- **Either way,** what they typed and chose comes back, and so do the cursor and the scroll position.
- **What can't go back** is listed with a Copy button. If a reload would clear something for good, such as a password or a chosen file, it asks first.

[Try it in your browser](https://therealsunson.github.io/stale-tab/)

## Use it

```bash
npm install stale-tab
```

With Vite, add the plugin and one call:

```js
// vite.config.js
import { defineConfig } from 'vite'
import staleTab from 'stale-tab/vite'

export default defineConfig({ plugins: [staleTab()] })
```

```js
// main.js
import { staleTab } from 'stale-tab'

staleTab()
```

Every build now has a `version.json` next to your page. The tab asks for it every five minutes, and when someone comes back to the tab.

Without Vite, publish that file yourself with `{"version": "1.4.2"}` in it, and tell the page which version it is: `staleTab({ version: '1.4.2' })`. Numbers like these only count when they go up. Anything else, such as a commit hash, counts when it is different.

It works with any framework and adds about 10 KB, compressed.

### With React

`staleTab()` works in a React app as it is. There is also a hook, for a component that has something to say:

```jsx
import { useStaleTab } from 'stale-tab/react'

function Upload() {
  const [isUploading, setIsUploading] = useState(false)
  useStaleTab({ busy: () => isUploading }) // no reload by itself until it is done
  // ...
}
```

The hook also returns the state of the tab, so you can draw the notice yourself. Two things are then yours to show. `reload()` gives you the names of anything a reload would clear for good, so you can ask first and then call `reload({ anyway: true })`. And `after.left` is what wasn't put back.

### Say which record is open

After a reload, a page can show another customer than before. So a field only gets its text back if what stands around it is still the same. If anything there has changed, the text is listed instead. When your page knows which record is open, say so, and only that counts:

```html
<form data-stale-tab-record="customer 5"></form>
```

## Options

| Option | |
| --- | --- |
| `owner` | A function that returns who is signed in. What one person typed is then never shown to another. Use it if people sign in to your site. |
| `busy` | A function that returns true while a reload would interrupt something, such as an upload. |
| `beforeReload` | Runs right before a reload, which waits for it, for 10 seconds at most. If your page asks "Leave site?" about unsaved changes, turn that off here. |
| `quietAfter` | How long a tab has to be in the background before it reloads by itself, in milliseconds. 5 minutes unless you say otherwise, `false` for never. |
| `every` | How often to ask for the version, in milliseconds. 5 minutes unless you say otherwise. |
| `url` | Where the version file is. `/version.json` unless you say otherwise. |
| `version` | The version of this page. The Vite plugin fills it in. |
| `words` | What the notice says, for another language. |
| `notice` | `false` if you draw your own. |

`staleTab()` returns the tab. Call `tab.saved()` when your page has saved what was typed, so there is nothing to bring back. A field with `data-stale-tab="off"` is left alone.

## How good it is

I built a form with each of 17 popular setups. A script filled in every field with the mouse and the keyboard, released a new version and pressed Reload.

| | Fields | Put back | Listed to copy | Lost |
| --- | ---: | ---: | ---: | ---: |
| Plain HTML, React, Vue, Svelte | 64 | 64 | 0 | 0 |
| React Hook Form, Formik, TanStack Form | 42 | 42 | 0 | 0 |
| Radix, Base UI, MUI, Headless UI, React Aria, Ant Design, Mantine, Chakra UI | 66 | 52 | 14 | 0 |
| react-select, react-datepicker, react-number-format | 3 | 2 | 1 | 0 |
| Tiptap, a rich text editor | 1 | 0 | 1 | 0 |

The first two rows count each form twice, once with a record that takes a moment to load. The forms and the script are in [bench](bench), so you can check it yourself.

## How it works

It remembers what each field held before someone touched it, and what stood around it. During the reload, the text waits in the tab's own `sessionStorage`, and it is removed when the new page has read it. A field then gets its text back if it still shows what it showed before they typed. If a colleague has changed it meanwhile, their change stays and the typed text is listed.

A tab never reloads by itself if anything would have to be listed or asked about. It also waits while a dialog is open, while something plays with sound, and while your page would ask "Leave site?".

## What it doesn't do

- **Fill in every control.** Sliders, searchable drop-downs and date pickers that a UI kit draws itself often have no real field behind them, and rich text editors never do. Those are listed to copy.
- **Repeat your page's own work.** A total, or an address looked up from a ZIP code, is left to your page.
- **Open things again.** A field that only appeared after a click, in a dialog for example, is listed.
- **Know every secret.** It never stores passwords, card numbers, PINs or one-time codes, but it can only go by the field's type, name and `autocomplete`. Mark anything else that is private with `data-stale-tab="off"`.
- **Get past a cache.** If a service worker keeps handing out the old page, the tab tries three times in a little over an hour, then waits for the person.
- **Promise the same in every browser.** The tests ran in Chromium, which Chrome and Edge are built on. It should work in current versions of Firefox and Safari, but I haven't tested them.

## Similar packages

Others do one half. [@plugin-web-update-notification](https://www.npmjs.com/package/@plugin-web-update-notification/vite) and [@almeidx/version-check](https://www.npmjs.com/package/@almeidx/version-check) notice a new version. [@github/session-resume](https://www.npmjs.com/package/@github/session-resume) and [form-persistence](https://www.npmjs.com/package/form-persistence) keep the text of a form. I found none that does both.

## Working on it

```bash
npm ci
npx playwright install chromium
npm test             # the rules, and a real browser
npm run test:tabs    # a real window, with a real switch to another tab
npm run demo         # demo/dist/index.html
cd bench && npm ci && npm run build && npm run measure
```

If you find a mistake, please open an issue.

## License

[MIT](LICENSE)
