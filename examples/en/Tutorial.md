# Getting started with Rowdini

In about ten minutes you prepare the switches for a new site. You check a table of twelve ports, fix its errors and generate a list of connections and one configuration file for each of the three switches.

Names and addresses are made up. The commands follow the notation of Cisco IOS and are cut down to the essentials. Do not load them onto a real device without checking them.

| File | Content |
| --- | --- |
| [`Table.csv`](https://apramhaas.github.io/Rowdini/examples/download.html?en/Table.csv) | Table with deliberate errors |
| [`Rules.rowdini-rules.json`](https://apramhaas.github.io/Rowdini/examples/download.html?en/Rules.rowdini-rules.json) | Six rule sets |
| [`Snippets.rowdini-snippets.json`](https://apramhaas.github.io/Rowdini/examples/download.html?en/Snippets.rowdini-snippets.json) | Four templates |
| [`Finished.rowdini.json`](https://apramhaas.github.io/Rowdini/examples/download.html?en/Finished.rowdini.json) | The finished project to compare with |

Click a file to download it.

If you only want to have a look, open `Finished.rowdini.json` with **File ▾ → Open project …**.

## 1. Import the table

1. Choose **File ▾ → Import table …** and then `Table.csv`. Separator and encoding are detected.
2. Click **Import**.

## 2. Bind rules

Rules are kept in named rule sets that do not belong to a particular table. Binding them decides which columns they check.

1. Click the **Rule sets** icon at the top (two lines with a tick and a cross), then **Import …** and choose `Rules.rowdini-rules.json`.
2. Click **Edit** next to a rule set and tick its columns under **Bound to**. **← All rule sets** takes you back to the list:

| Rule set | Columns |
| --- | --- |
| Description | Description |
| Host name | Switch |
| IPv4 address | MgmtIP |
| Port mode | Mode |
| Required | Switch, MgmtIP, Port, Mode, Description |
| VLAN | VLAN |

“Required” now belongs to five columns. If you change the rule set, the change applies to all of them.

The VLAN is different: only access ports need one, trunk ports do not. In the rule set “VLAN”, the rule **Required** therefore has the condition `%Mode% == "Access"` under **Message and condition**.

The status bar now shows 7 errors and 2 warnings. Errors block the output, warnings do not.

## 3. Fix the data

**F8** takes you from problem to problem. The list **Problems** gives the reason. To change a cell, select it and type.

| Row | Column | Before | Correct |
| --- | --- | --- | --- |
| 3 | Switch | `sw_ground` | `sw-ground` |
| 6 | MgmtIP | `192.0.2` | `192.0.2.12` |
| 7 | VLAN | empty | `20` |
| 8 | Mode | `Trnk` | `Trunk` |
| 10 | Description | `Room 202?` | `Room 202` |

The port is missing in rows 10 to 12. You can fill it in without typing: select the cell `Gi1/0/1` in row 9 and drag the small square at its corner down to row 12. Rowdini counts on to `Gi1/0/4`.

What remains is a space after “Room 201”. Click **Remove spaces at the edges** in the list **Problems**.

## 4. First output file

The first file is a list for the people who plug in the cables on site.

1. Click `Output.txt` on the left, change the file name to `Connections.txt` and click **Apply**.
2. Choose **File ▾ → Snippets …**, click **Import …** and choose `Snippets.rowdini-snippets.json`.
3. Insert “Header” and then “Connection”.
4. Delete the empty block “Repeated” from its menu **⋯**.

Click “Connection” on the left. The preview shows the result for the selected table row.

| Notation | Meaning |
| --- | --- |
| `%Switch%` | value from the column “Switch” |
| `%Port[6,$]%` | the port from the seventh character on, `Gi1/0/3` becomes `3` |
| `/IF … /ELSE … /FI` | text that depends on a condition |
| `//` | comment, not part of the output |

## 5. One file per switch

Now for the configurations. Every switch gets a file of its own that contains only its ports.

1. Click **+ Output file** and then the name of the new file.
2. Enter `%Switch%.cfg` as the file name and choose “One file per value in ‘Switch’” under **Split**. Click **Apply**.
3. Click the empty block “Repeated” of the new file. The **Snippets** window now inserts there.
4. Insert “Switch header” and “Port” and delete the empty block “Repeated”.

“Switch header” is a series field. It appears once in every file and fills in the host name and the management IP. “Port” is repeated for every row of the switch and writes different commands for access and trunk ports.

## 6. Generate the output

Click **Generate output**. You get `Connections.txt`, `sw-ground.cfg`, `sw-floor1.cfg` and `sw-floor2.cfg`. **Save all as ZIP** puts them into one file.

**Ctrl+S** saves the project. For the next site you only import a new table with the same column names. Rules and templates stay in place.
