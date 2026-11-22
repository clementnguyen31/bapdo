# iOS Shortcut: send Apple Health data to the dashboard

Every evening at 23:00, a personal automation reads today's values from Apple Health
(weight, dietary energy and macros written by Yazio, steps) and sends them to
`POST /api/ingest`. Re-running it is safe: the API upserts on the date, and empty or
zero values never overwrite what is already stored.

French iOS labels are given in parentheses.

## Before you start

- The dashboard is deployed and you know its URL, e.g. `https://lean-bulk.vercel.app`.
- You have the `INGEST_TOKEN` value from your Vercel environment variables.
- In the **Health** app, set units to **kg** for weight and **kcal** for energy
  (Health → profile picture → Units / *Unités de mesure*). The Shortcut sends raw
  values; the API rejects implausible ones (e.g. 54 300 for a weight).
- Yazio → Settings → Apple Health: allow it to *write* energy, protein, fat and carbohydrates.

## 1. Create the Shortcut

Open **Shortcuts** → **+** and name it `Envoyer santé`. Add the following actions in order.

### Date

1. **Date** (*Date*) → set to *Current Date* (*Date actuelle*).
2. **Format Date** (*Formater la date*) → Date Format: *Custom* (*Personnalisé*),
   format string `yyyy-MM-dd`. Rename the output variable **Jour** (tap the
   output → *Rename*).

### Weight (latest weigh-in of the day)

3. **Find Health Samples** (*Rechercher des échantillons de santé*):
   - Type: **Weight** (*Poids*)
   - Filter: *Start Date* **is today** (*Date de début* · *est aujourd'hui*)
   - Sort by: *Start Date*, *Latest First* (*Plus récent en premier*)
   - Limit: **1**
4. **Get Details of Health Sample** (*Obtenir les détails de l'échantillon de santé*) →
   **Value** (*Valeur*). Rename the output **Poids**.

### Dietary energy and macros (sum of the day)

Repeat this 3-action block four times, once per type:

| Type in Health                                   | Rename the result |
| ------------------------------------------------ | ----------------- |
| Dietary Energy (*Énergie alimentaire*)           | **Kcal**          |
| Protein (*Protéines*)                            | **Proteines**     |
| Total Fat (*Lipides totaux*)                     | **Lipides**       |
| Carbohydrates (*Glucides*)                       | **Glucides**      |

5. **Find Health Samples**:
   - Type: the type from the table
   - Filter: *Start Date* **is today**, and add a second filter *Source* **is** `YAZIO`
     (avoids double counting if another app also writes nutrition)
   - No limit
6. **Get Details of Health Sample** → **Value**.
7. **Calculate Statistics** (*Calculer des statistiques*) → **Sum** (*Somme*).
   Rename the output as in the table.

### Steps (sum of the day)

8. **Find Health Samples**:
   - Type: **Steps** (*Pas*)
   - Filter: *Start Date* **is today**, and *Source* **is** your iPhone (or your
     Apple Watch if you wear it all day). Raw samples from both devices overlap,
     so summing all sources would roughly double the count.
9. **Get Details of Health Sample** → **Value**.
10. **Calculate Statistics** → **Sum**. Rename the output **Pas**.

### Send

11. **Get Contents of URL** (*Obtenir le contenu de l'URL*):
    - URL: `https://<your-app>.vercel.app/api/ingest`
    - Tap *Show More* (*Afficher plus*):
      - Method (*Méthode*): **POST**
      - Headers (*En-têtes*):
        - `Authorization` → `Bearer <INGEST_TOKEN>` (one space after `Bearer`)
        - `Content-Type` → `application/json`
      - Request Body (*Corps de la requête*): **JSON**, add these fields:

        | Key         | Type   | Value         |
        | ----------- | ------ | ------------- |
        | `date`      | Text   | **Jour**      |
        | `weight_kg` | Number | **Poids**     |
        | `kcal`      | Number | **Kcal**      |
        | `protein_g` | Number | **Proteines** |
        | `fat_g`     | Number | **Lipides**   |
        | `carbs_g`   | Number | **Glucides**  |
        | `steps`     | Number | **Pas**       |

12. (Optional, for testing) **Show Result** (*Afficher le résultat*) with the output of
    *Get Contents of URL*. You should see `{"ok":true,"saved":{…}}`.

Run the Shortcut once by hand. iOS asks for Health access the first time: allow
every type. Then refresh the dashboard.

## 2. Schedule it daily at 23:00

1. Shortcuts → **Automation** (*Automatisation*) → **+** → **Time of Day** (*Heure de la journée*).
2. Time: **23:00**, Repeat: **Daily** (*Tous les jours*).
3. Choose **Run Immediately** (*Exécuter immédiatement*) and turn off *Notify When Run*
   if you don't want a banner.
4. Next → select the `Envoyer santé` Shortcut → Done.

## 3. Weekly report for your AI (Monday morning)

The dashboard builds a weekly report in Markdown: summary, day-by-day table, 6-week
trend, position against the target pace, your current targets and instructions asking
the AI for a new calorie target. You can get it two ways.

**From the dashboard:** section *Bilan hebdo pour l'IA* → pick the week → **Partager**
(iPhone share sheet: choose ChatGPT, Claude, Messages…) or **Copier** and paste it into
your AI. Then apply the answer in *Réglages*.

**Automatically every Monday** with a second Shortcut, `Bilan hebdo`:

1. **Get Contents of URL** (*Obtenir le contenu de l'URL*):
   - URL: `https://<your-app>.vercel.app/api/export`
   - Method: **GET**
   - Header: `Authorization` → `Bearer <INGEST_TOKEN>` (same token as the ingest)
2. Then pick one ending:
   - **Copy to Clipboard** (*Copier dans le presse-papiers*) followed by **Show
     Notification** (*Afficher la notification*) with the text `Bilan prêt : colle-le
     dans ton IA`. Works with any AI app.
   - Or, if your AI app provides a Shortcuts action (e.g. *Ask ChatGPT*), pass it the
     output of step 1 directly and add **Show Result** to read the answer.
   - Or **Share** (*Partager*) to choose the app each time. The share sheet needs you,
     so in the automation below pick *Run After Confirmation* instead of *Run Immediately*.

Automation: **Automation → + → Time of Day**, **Monday 9:30**, Repeat **Weekly**, then
select `Bilan hebdo`. Without a `week` parameter the endpoint returns the last completed
week (or the current week if called on a Sunday), so Monday morning = the week that
just ended, after the nightly sync. For a specific week:
`/api/export?week=2026-11-16` (any date of that week works).

## Tips and troubleshooting

- **Health is locked while the iPhone is locked.** If the automation runs on a locked
  phone, Health queries can come back empty and nothing is sent (empty values are
  ignored, so nothing is erased either). If you often miss days, duplicate the
  Shortcut as `Envoyer santé (hier)`: after step 1 add **Adjust Date** (*Ajuster la
  date*) → *Subtract 1 day*, format that adjusted date as **Jour**, set every
  *Start Date* filter to **is** the adjusted date (instead of *is today*), and
  schedule it at 9:00. This also catches food logged after 23:00.
- **401 unauthorized**: the header must be exactly `Authorization: Bearer <token>`.
- **400 … must be between …**: check Health units (kg / kcal).
- **Decimal commas**: the API accepts `54,3` as well as `54.3`.
- Test from a computer:

  ```bash
  curl -X POST https://<your-app>.vercel.app/api/ingest \
    -H "Authorization: Bearer $INGEST_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"date":"2026-11-22","weight_kg":54.4,"kcal":2410}'
  ```
