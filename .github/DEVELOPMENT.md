# Development

`npm run publish` skips `.github`, so the tests and this file stay out of the Raycast Store.

```sh
npm install
npm run dev    # loads the extension into Raycast
npm run lint

npm --prefix .github/tests install
npm --prefix .github/tests test               # unit tests
npm --prefix .github/tests run test:demo      # runs the client against the public demo
```
