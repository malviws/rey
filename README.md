# Rey

Rey is a follow-up assistant for salespeople who use HubSpot. It runs on your own computer, reads the leads, emails, calls and meetings you have in HubSpot, and uses the AI model Claude to tell you who needs you today and to write the first draft.

You may read this code and try Rey with the sample data. To use it with your own HubSpot you need a licence: write to shabbirmalviwala@gmail.com. Made by Shabbir Malviwala, https://www.bearlyberliner.com/rey

![Rey's start page: a short plan for the day, the next eight steps in order with a reason for each, the upcoming meetings, the latest activity and a box to ask Rey a question.](docs/rey.webp)

*The start page with the sample data. All people and companies in it are invented.*

You decide what happens with the drafts. Rey never sends an email. It only changes something in HubSpot, or posts to Slack, when you press the button for it.

## What it does

- **Home.** What to do today, in order: replies you owe, meetings to prepare, calls worth making, leads going quiet. You can also ask Rey questions about your pipeline here.
- **Inbox.** Leads who wrote to you and have no answer yet, longest wait first.
- **Leads.** All your leads, scored by the last real contact: hot within 7 days, warm within 30, cold after that.
- **Lead page.** A summary of the whole history, what you still owe, and a follow-up email that continues the last conversation. You can also start from one of five templates, or get a plan of several steps for a lead that went quiet. Short notes become clean HubSpot notes and tasks.
- **Call list.** The companies and people worth a call today, each with a reason and an opening line.
- **APAC/Americas calls.** Contacts far away with their local time, whoever is at work right now first.
- **Meetings.** A one-page brief before a meeting, or a full preparation with agenda, questions, competitors and news about the company. After a recorded call: a recap, the follow-up email and an update for your team.
- **Pipeline and deal review.** Your leads by stage. For a single deal: where it stands, who is involved, what is missing and what to do next.
- **Prospects.** New companies that fit your ideal customer, found on the web and checked against your HubSpot.
- **Day wrap.** What you got done today and what to start with tomorrow.

## What you need

| | |
|---|---|
| A computer | Windows 10 or newer, or a Mac |
| Node.js 20.9 or newer | Free, from [nodejs.org](https://nodejs.org). It runs Rey. |
| HubSpot with Sales Hub Professional or Enterprise | Leads are part of these plans. On other plans Rey has no leads to work with. |
| A HubSpot key | [How to create it](#hubspot) |
| A Claude API key | [How to create it](#claude). You pay Anthropic for what you use. |
| Fireflies and Slack | Optional. For recorded calls and for team updates. |

Want to look first? Install Rey, then choose **Try it with sample data**. That needs no keys, sends nothing anywhere and saves nothing.

## Install it on Windows

1. On the GitHub page choose **Code**, then **Download ZIP**, and unpack it. If you got Rey as a ZIP file, unpack that one.
2. Put the unpacked folder into your own user folder: type `%USERPROFILE%` in the address bar of the Explorer and press Enter. Don't use Documents or the desktop: OneDrive often copies them to the cloud, and Rey keeps your keys in its folder.
3. Download Node.js from [nodejs.org](https://nodejs.org) (the version marked LTS) and install it with the suggested settings.
4. Open the unpacked folder and double-click **Start Rey**. If Windows warns you about an unknown file, choose **More info** and then **Run anyway**.
5. A black window opens. The first start takes a few minutes. Then Rey opens in your browser at **http://127.0.0.1:3030**.

## Install it on a Mac

1. On the GitHub page choose **Code**, then **Download ZIP**, and unpack it. If you got Rey as a ZIP file, unpack that one.
2. Put the unpacked folder into your home folder: in Finder, choose **Go**, then **Home**. Don't use Documents or the desktop: iCloud often copies them to the cloud, and Rey keeps your keys in its folder.
3. Download Node.js from [nodejs.org](https://nodejs.org) (the version marked LTS) and install it.
4. Open the app **Terminal**. Type `cd` and a space, drag the unpacked folder into the window and press Enter.
5. Type `npm install` and press Enter. Wait until it is done.
6. Type `npm start` and press Enter. The very first start can take a minute.
7. Open **http://127.0.0.1:3030** in your browser.

Rey runs as long as this window stays open. Close the window to stop it. Next time, double-click **Start Rey** again on Windows, or repeat steps 4, 6 and 7 on a Mac.

## Set it up

The first time, Rey opens its setup page. The same page is later called **Settings**.

### HubSpot

1. In HubSpot, open **Development**, then **Keys** and **Service keys**. You need to be a super admin or have the permission for developer tools. If you don't see it, ask the person who manages HubSpot in your company.
2. Choose **Create service key** and call it Rey.
3. Choose **Add new scope** and tick the permissions below, then **Update**.
4. Choose **Create**, show the key, copy it and paste it into Rey.
5. Rey checks the key and shows what it can read. Then choose yourself from the list of users.

| Permission (scope) | What Rey uses it for |
|---|---|
| `crm.objects.owners.read` | to know which HubSpot user you are |
| `crm.objects.leads.read` | your leads and their stages |
| `crm.objects.leads.write` | moving a lead to another stage |
| `crm.objects.contacts.read` | contacts, calls, meetings, notes and tasks |
| `crm.objects.contacts.write` | saving notes and tasks |
| `crm.objects.companies.read` | companies |
| `crm.objects.deals.read` | deals and their stages |
| `sales-email-read` | the text of your emails with a contact |

A private app token with the same permissions works as well. HubSpot doesn't document the permission for every single request. If it refuses one, Rey tells you which permission to add.

### Claude

1. Sign in to the [Claude Console](https://platform.claude.com). This is a separate account from the Claude chat app.
2. Add credit under billing.
3. Open **API keys**, choose **Create key**, copy it and paste it into Rey. Checking it is free.
4. Choose a model. Claude Opus 5.6 is the default and writes best. Sonnet and Haiku cost less.

Anthropic charges for the amount of text that is read and written. Rey writes some texts as soon as you open a page: the plan for your day, a lead's summary, what was agreed in the last recorded call, a meeting brief, the call list, a deal review and the day wrap. It keeps them, so opening the page again costs nothing until something new is logged or the next day begins. Only what was agreed in a call is written again after you restart Rey. Everything else, such as an email, is written when you ask for it. Call lists, deal reviews and the prospect search read the most and cost the most. Web searches cost extra, 10 US dollars per 1,000 searches: a full meeting preparation makes up to 6, a prospect search up to 12. You can set a spending limit in the Claude Console.

Claude Opus 5.6 needs Anthropic's standard data retention of 30 days. If your Claude account has zero data retention, choose Claude Opus 5.5.

### About you and your company

Your name and role, what you sell, who your ideal customer is, results you may mention, competitors, and how your emails should sound. Everything Rey writes is based on this, so be specific: it makes the biggest difference to the drafts.

### Extras

- **Fireflies**: copy the API key from the developer settings in Fireflies. Without it there are no recaps of recorded calls.
- **Slack**: on api.slack.com/apps, create an app, switch on **Incoming Webhooks**, add a webhook for one channel and copy its address. Rey shows you the text first and posts it when you confirm.
- **Goals per day** for calls, emails and meetings.

## Where your data goes

Rey has no server of its own and collects nothing about you. It talks to these services only, each with your own key:

| Service | What it receives | When |
|---|---|---|
| HubSpot | Requests for your leads, contacts, companies, deals, emails, calls, meetings, notes and tasks | When you open a page or ask Rey a question, and once a minute while the home page is open |
| | A new note, a new task or a new lead stage | Only when you press the button |
| Anthropic (Claude) | Your profile from the settings, and what the task needs: names, job titles, email addresses, emails, notes, call and meeting texts, transcripts, deal details, your questions | When Rey writes something |
| | For the full preparation of a meeting, Claude also searches the web for the company you meet. | Only when you press **Write it** next to "The company" |
| | For prospects, also the names of companies in your HubSpot, so that they are left out. Claude then searches the web. | When you start the search |
| Fireflies (optional) | Requests for the list of your last 50 recordings and for the text of a single recording | When you open a lead, a meeting, a deal or the call list, when you ask Rey about a lead, and once a minute while the meetings page is open |
| Slack (optional) | The team update | Only when you confirm it |

There is one exception: the installation downloads the packages Rey is built with from registry.npmjs.org. Nothing about you or your customers goes there.

Your customers' data goes to Anthropic through your own account. Check with your company that this is fine before you start.

## Where your keys are

Everything except the chat with Rey is in the folder `.rey` inside Rey's folder, on your computer:

- `.rey/config.json`: your keys and your profile. The keys are readable in this file, so treat it like a password. Don't send the folder to anyone, and don't keep it in a shared drive or in a folder that OneDrive, iCloud or Dropbox copies to the cloud.
- `.rey/cache`: answers Rey has written, with customer data in them.

The chat is kept in your browser until you delete it or your settings. The browser only ever gets the last four characters of a key.

Rey has no login. It only answers on this computer, so nobody on your network can open it. But anyone signed in on the same computer can open Rey while it is running, so don't use it on a shared computer. Don't run it on a server either.

## Update to a new version

1. Stop Rey and unpack the new version into a new folder.
2. Copy the folder `.rey` from the old folder into the new one. On a Mac, press Cmd + Shift + . in Finder to see it.
3. Start Rey in the new folder as described above.
4. Check that everything is there, then delete the old folder.

## Remove it

1. In Rey, open **Settings** and choose **Delete my settings**. This removes the keys, the profile and all saved answers from your computer, and the chat with Rey from the browser you are using.
2. Stop Rey and delete its folder.
3. Delete the keys in HubSpot, the Claude Console, Fireflies and Slack. Until then they stay valid.

## If something doesn't work

- **Rey asks for Node.js, or `npm` is not recognised.** Node.js is missing, or the window was already open when you installed it. Open a new window.
- **The browser can't reach the page.** Rey isn't running. Start it and leave the black window open.
- **"address already in use".** Rey is already running in another window. Use that one, or close it first.
- **A permission is missing.** Add the one Rey names to your key in HubSpot. The key stays the same.
- **Something looks outdated.** Rey keeps answers until something new is logged. The round arrow next to a text writes it again.

## Good to know

- Rey can be wrong. Read a draft before you send it, and check a summary before you rely on it.
- HubSpot is retiring the version of its interface that Rey uses to find linked records on 30 March 2027. Rey needs an update by then.

## For developers

Next.js 16, TypeScript and Tailwind. `npm run dev` starts it with live reload (Next.js may then ask registry.npmjs.org for its newest version), `npm run typecheck` checks the types. After changing the code, run `npm run build` before `npm start`.

- `lib/config.ts` is the only place that reads settings.
- The email templates are in `lib/templates.ts`, the scoring rule is in `lib/score.ts`, and each prompt is next to the feature it belongs to in `lib/`.
- The sample data is in `lib/sample/`.

## Licence

You may read this code and try Rey with the sample data. To use it with your own HubSpot you need a licence: write to shabbirmalviwala@gmail.com. What a licence covers is in [LICENSE](LICENSE).

Made by Shabbir Malviwala, https://www.bearlyberliner.com/rey
