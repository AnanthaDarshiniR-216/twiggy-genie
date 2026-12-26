# Twiggy Genie

Still to do, and only you can do these:

  1. Get an LLM key. A free Gemini key from aistudio.google.com works. Then run $env:LLM_API_KEY="..."; npm run eval -- --write-readme. That runs the real
  evals and fills the README with honest numbers.
  2. Push the repo. Create a public repo under AnanthaDarshiniR-216 after the brief unlocks, then run:

     cd C:\Users\annkanna\Downloads\Darshini\twiggy-genie
     git remote add origin https://github.com/AnanthaDarshiniR-216/<repo>.git
     git push -u origin master

  3. Deploy. On Render, choose New, then Blueprint, pick the repo, and set LLM_API_KEY. Afterwards, replace <LIVE_URL> in the README with the real address.

  Open risks:

  - The model-dependent behaviour, such as asking one clarifying question and tool choice, is untested until you run the evals. I'll tune the prompt from
  the failures once you share them.
  - The commit author email is a placeholder, noreply@example.com. Set your own with git config before pushing.To get chat working:

  1. Get a free Gemini key. Go to https://aistudio.google.com/apikey (https://aistudio.google.com/apikey), sign in with a Google account, click Create API
  key, and copy it.
  2. Paste it into the .env file. Open C:\Users\annkanna\Downloads\Darshini\twiggy-genie\.env in Notepad and fill in this line:

     LLM_API_KEY=your-key-here

     Save the file. It is git-ignored, so the key won't be pushed to GitHub.

  3. Restart the server. In the terminal running npm start, press Ctrl+C, then run npm start again.
  4. Try a chat message, for example: "order something spicy under 300 that arrives in 30 minutes".

  When you deploy to Render, set LLM_API_KEY in Render's environment settings, not in the repo.

  Once chat works, run npm run eval -- --write-readme in a second terminal. That runs the real evals and puts the results in the README. Share any failures
  and I'll tune the prompt.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/ccb14059-fb3b-49f2-be73-11b6e3fc3926).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
