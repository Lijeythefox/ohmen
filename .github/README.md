# Ohmen

The website for Ohmen: seven small circuit board tools on a keyring.

**Nothing here has been built or tested yet.** The boards have only been designed and checked on a computer. The readings on the displays are made up.

## Run it on your own computer

You need [Node](https://nodejs.org) 22 or newer.

```
npm ci
npx astro dev
```

Every change on the `main` branch goes online by itself. The steps are in `.github/workflows/pages.yml`.

Some scripts in `tools` need the board design files, which aren't in this repo.
