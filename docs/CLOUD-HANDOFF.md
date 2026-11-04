# Codex Cloud handoff

Prepared: 2026-11-04. Status: GitHub upload in progress to the private repository https://github.com/lzyoud99/tokyo-slipstream. Cloud environment setup is still pending.

## Source

The six files in dist/ were copied from the PC working checkout at C:/Users/Coura/Documents/Codex/2026-10-27/i/outputs/tokyo-slipstream-sites-work/dist. The source checkout reported commit 64ad8c7 (Update Site source) and a clean working tree when inspected. This is the current local source, not an independently verified copy of the live deployment.

Live site recorded in the project chat: https://tokyoslipstream.professionalpro-1.chatgpt.site/

No install or build step is needed; serve dist/ through HTTP. No environment secrets are known to be required to run the static game.

## Instructions and outstanding work

The user explicitly put the gameplay and visual edits ON HOLD until vehicle reference images are gathered and the vehicle shapes are settled. Migration does not lift that hold. Read PENDING-EDITS.md for the full backlog, including steering acceleration and a crash screen matching the vehicle and surroundings.

The original seven vehicles' rear views and interiors were described as good. The user's latest complete checklist requests front, front three-quarter, side, rear three-quarter, rear, top-down and interior/rider views for all 22 vehicles. A later reference-image chat uses a five-view approval process for the GT-R Nismo; preserve both contexts and resolve differences with the user when development resumes.

## Conversation preservation

- chat-history/tokyo-slipstream.md: visible text from all 110 turns returned for PC chat 01a1805d-e50e-7212-aece-68e9466d539d. Individual messages may be truncated by the history API. Tool outputs and reasoning are omitted.
- chat-history/vehicle-reference-checklist.md: both turns returned for ChatGPT chat 6aeb700b-3814-83e9-afb6-e81948728679. Five GT-R reference views were approved in that chat, but saving their files was not confirmed.
- The original racing-game chat 01a16a1a-d3ee-76d3-9121-0350036daae9 returned no turns in this session. Its history has not been recovered.
- This project-organization chat 01a1a8e7-0f9c-7ed1-a87a-256f9fe831b3 established the user's request to group related chats and transfer Tokyo Slipstream to Codex Cloud for access across devices.

These are text records, not migrated native chats. Existing local Codex chats cannot currently be handed off directly to a Codex Cloud environment.

## Missing assets and exclusions

No separate reference-image files were found under the PC chat workspace. Reference images and city palettes attached to chats are NOT included unless embedded in the game itself. Browser localStorage saves (scores, preferences, ghosts) have not been exported. Older ZIP/TAR backups remain in their original PC folder and are not part of this initial source snapshot. Site hosting metadata, credentials, and the old checkout's .git directory were not copied.

## Cloud steps still required

1. Select or create a private GitHub repository and upload the reviewed source and documentation.
2. In ChatGPT, choose Work in > Cloud > Select environment, create an environment using that repository, and review/publish its setup.
3. Start a new cloud chat with: Read README.md, docs/CLOUD-HANDOFF.md and docs/PENDING-EDITS.md. Continue Tokyo Slipstream with the edit hold in place. First report the imported source and missing references; do not alter gameplay yet.
4. Recover and add missing reference images and original history when available. Keep the original local chats and files as backups.

Official setup: https://learn.chatgpt.com/docs/cloud
Existing chat handoff limitation: https://learn.chatgpt.com/docs/remote-connections

