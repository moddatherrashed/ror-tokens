# example

Runnable demo for `ror-tokens`. Nothing fancy — just issue, verify, hand off, relinquish.

From the repo root (build the library first):

```bash
yarn build
cd example
yarn
yarn start
```

Installed from npm instead of a local checkout? Change the dependency in `package.json`:

```json
"ror-tokens": "^1.0.1"
```

Then `yarn && yarn start`.

Optional: set a real secret so it doesn't land in your shell history.

```bash
APP_SECRET='something-long' yarn start
```
