# Getting started with Rowdini

In about ten minutes you check a table of twelve subscribers, fix its errors and generate four text files from it. Names, numbers and commands are made up.

| File | Content |
| --- | --- |
| `Table.csv` | Table with deliberate errors |
| `Rules.rowdini-rules.json` | Five rule sets |
| `Snippets.rowdini-snippets.json` | Four templates |
| `Finished.rowdini.json` | The finished project to compare with |

If you only want to have a look, open `Finished.rowdini.json` with **File ▾ → Open project …**.

## 1. Import the table

1. Choose **File ▾ → Import table …** and then `Table.csv`. Separator and encoding are detected.
2. Click **Import**.

## 2. Bind rules

Rules are kept in named rule sets that contain no column names. That is why they fit any table.

1. Click the **Rule sets** icon at the top (two lines with a tick and a cross), then **Import …** and choose `Rules.rowdini-rules.json`.
2. Click **Edit** next to a rule set and tick its columns under **Bound to**. **← All rule sets** takes you back to the list:

| Rule set | Columns |
| --- | --- |
| Device type | Device |
| Digits only | Group |
| Phone number | Number |
| Required | LastName, Site |
| Short name | LastName |

“Required” now belongs to two columns. If you change the rule set, the change applies to both.

The status bar now shows 4 errors and 3 warnings. Errors block the output, warnings do not.

## 3. Fix the data

**F8** takes you from problem to problem. The list **Problems** gives the reason. To change a cell, select it and type.

| Row | Column | Before | Correct |
| --- | --- | --- | --- |
| 3 | Number | `+49 221 4710102` | `492214710102` |
| 6 | Number | `492214710104` (duplicate) | `492214710105` |
| 8 | LastName | `Weber; Sales` | `Weber` |
| 10 | Group | `two` | `1` |
| 12 | Device | `Desk` | `Deskphone` |

What remains is a space after “Ines”. Click **Remove spaces at the edges** in the list **Problems**.

## 4. First output file

1. Click `Output.txt` on the left, change the file name to `Subscribers.txt` and click **Apply**.
2. Choose **File ▾ → Snippets …**, click **Import …** and choose `Snippets.rowdini-snippets.json`.
3. Insert “Header” and then “Subscriber”.
4. Delete the empty block “Repeated” from its menu **⋯**.

Click “Subscriber” on the left. The preview shows the result for the selected table row.

| Notation | Meaning |
| --- | --- |
| `%FirstName%` | value from the column “FirstName” |
| `%Number[$-2,$]%` | the last three characters of the number |
| `/IF … /ELSE … /FI` | text that depends on a condition |
| `//` | comment, not part of the output |

## 5. One file per site

1. Click **+ Output file** and then the name of the new file.
2. Enter `Phones-%Site%.txt` as the file name and choose “One file per value in ‘Site’” under **Split**. Click **Apply**.
3. Click the empty block “Repeated” of the new file. The **Snippets** window now inserts there.
4. Insert “Site header” and “Phone” and delete the empty block “Repeated”.

## 6. Generate the output

Click **Generate output**. You get `Subscribers.txt`, `Phones-North.txt`, `Phones-South.txt` and `Phones-West.txt`. **Save all as ZIP** puts them into one file.

**Ctrl+S** saves the project. Next time you only import a new table with the same column names. Rules and templates stay in place.
