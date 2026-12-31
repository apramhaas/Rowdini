# Rowdini help

[Deutsche Fassung](../de/Hilfe.md) · [Open the program](https://apramhaas.github.io/Rowdini/) · [Tutorial](../../examples/en/Tutorial.md)

This page explains how Rowdini is built up and how its parts work together. If you would rather try something right away, start with the [tutorial](../../examples/en/Tutorial.md).

- [The concept](#the-concept)
- [Creating projects and output files](#creating-projects-and-output-files)
- [Managing data](#managing-data)
- [Rules](#rules)
- [Macro editor](#macro-editor)
- [Decisions with /IF](#decisions-with-if)
- [Snippets](#snippets)
- [Generating output](#generating-output)
- [Import and export](#import-and-export)
- [Using it without internet access](#using-it-without-internet-access)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [More ideas](#more-ideas)

## The concept

Rowdini fills text templates with the data of a table, much like a mail merge. The result is scripts, configuration files or lists. Before anything is written, rules check the data.

One example accompanies you through this help: a new site gets several network switches. The table has one row per port, with switch, management IP, port, mode, VLAN and description. Rowdini turns it into one configuration file per switch. The commands follow the notation of Cisco IOS. You do not need to know them, because Rowdini writes any text you like.

```mermaid
flowchart LR
  T[Table] --> R{Rules}
  R -- errors --> K[Fix the data]
  K --> T
  R -- all fine --> V[Templates]
  B[Snippets] -.-> V
  V --> A[Output files]
```

![The table at the top, the output files at the bottom left, the macro editor in the middle, the preview on the right](overview.png)

| Term | Meaning |
| --- | --- |
| Project | Everything together: the table, the bound rule sets and the output files with their templates. It is saved as one file. |
| Table | Your data. Every column is available as a variable in the templates. |
| Output file | A text file that Rowdini generates. It consists of one or more blocks. |
| Block | A piece of template, the macro. Its type decides how often it is written. |
| Snippet | A block that you keep for other projects. |
| Rule set | Named rules that you bind to any number of columns. |

The program runs entirely in the browser. Tables and templates never leave your computer.

At the top right, the circled question mark opens this help. The moon and sun next to it switch between light and dark mode, and the browser remembers your choice. Until you switch, Rowdini follows your system.

## Creating projects and output files

### Project

An empty project is there when you start. Its table has one column and no rows. Create another one with **File ▾ → New project**. Change its name with **File ▾ → Rename project …**. The name is also used as the file name when you save.

> [!IMPORTANT]
> Save your project as a file with **Ctrl+S**. The browser only remembers its state while the tab is open. If you close the tab with unsaved changes, the browser asks first.

### Output file

1. Click **+ Output file** at the bottom left.
2. Click the name of the new file. Its properties open.
3. Enter the file name with its extension, for example `Connections.txt`, and click **Apply**.

| Property | Meaning |
| --- | --- |
| **File name** | Name of the generated file. If the file is split, the name may contain variables. Rowdini replaces characters that are not allowed in file names with `_`: `Gi1/0/1` becomes `Gi1_0_1`. |
| **Split** | A single file, or one file per value of a column |
| **Encoding** | UTF-8, UTF-8 with BOM, UTF-16 LE or Windows-1252 (ANSI) |
| **Line ending** | LF for Linux, CRLF for Windows |

### One file per value

**Split** turns one template into a whole series. If you choose the column “Switch” and the file name `%Switch%.cfg`, you get `sw-ground.cfg`, `sw-floor1.cfg` and so on. Each file contains only the ports of its switch. Without a variable in the file name, the files are numbered. Rows without a value in this column are not written to any file, and Rowdini warns you about them.

### Blocks

Add blocks from the menu **⋯** of an output file. They are written from top to bottom.

| Type | Is written | Typical use |
| --- | --- | --- |
| Simple | once per file, exactly as entered | headers and footers |
| Repeated | once for every table row | the commands for each port |
| Series field | once per file of a series, with the values of the first row of that file | host name and management IP of the switch |

In a simple block, variables, conditions and comments are **not** evaluated. A series field is only available in split files.

The menu **⋯** of a block changes its name, type and position, or deletes it.

## Managing data

The table works much like Excel.

| Task | How to do it |
| --- | --- |
| Change a cell | Select it and type to replace the content. **F2** edits it, with the cursor at the end. **Enter**, **Tab** or a click elsewhere keeps the value, **Esc** discards it. |
| Copy from Excel | Copy the range in Excel, select the target cell, press **Ctrl+V**. Missing rows and columns are created. If the table has no rows yet, **Ctrl+V** is enough. |
| Add a row or column | Icons in the toolbar |
| Insert or delete rows | Right-click the row, also for several selected rows |
| Rename, insert, move or delete a column | Menu **⋯** in the column heading |
| Sort | Click the column heading, click again to reverse the order. Shift+click adds more columns. |
| Find and replace | **Ctrl+F** or the magnifier in the toolbar, see below |
| Fill a series | Drag the small square at the corner of the selection, see below |
| Delete all rows | **File ▾ → Delete all table rows**. Columns and rules stay. |
| Undo | **Ctrl+Z**, redo with **Ctrl+Y** |

Good to know:

- Column names consist of letters, digits, `_` and `-`. Rowdini replaces other characters with `_`.
- When you rename a column, Rowdini updates the variables in the templates, file names and rule conditions of the project.
- Sorting really changes the order of the rows, so it also changes the order in the output.

### Find and replace

**Ctrl+F** opens the search above the table, **Ctrl+H** goes straight to the field **Replace with**. All matches are highlighted. **Enter** goes to the next one, **Shift+Enter** to the previous one, **Esc** closes the search and selects the cell that was found.

- **Replace** changes the outlined match and goes to the next one. **Replace all** changes all of them at once, and a single **Ctrl+Z** undoes it.
- Use the selection **All columns** to limit the search to one column. **Whole cell** only finds cells that consist of exactly the search text.
- If the table only shows rows with problems, the search only covers these rows.

In the macro editor, **Ctrl+F** opens the search of the browser.

### Filling a series

Drag the small square at the corner of the selected cell down. The number at the end counts up:

| Selected | Result |
| --- | --- |
| `Port01` | `Port02`, `Port03`, `Port04` |
| `Gi1/0/9` | `Gi1/0/10`, `Gi1/0/11` |
| `10.0.0.254` | `10.0.0.255`, `10.0.1.0` |
| `10` and `20` | `30`, `40`, `50` |
| `Access` | `Access`, `Access` |

Hold **Ctrl** while dragging to copy only. Dragging up and to the sides works, too.

## Rules

Rules find errors in the data before they end up in a file. They are kept in rule sets. A rule set does not belong to a particular table, so you can reuse it anywhere. You can bind it to several columns, and a column can have several rule sets.

![The Rule sets window with an opened rule set](rules.png)

### Creating and binding a rule set

1. Click the **Rule sets** icon in the toolbar (two lines with a tick and a cross), then **+ New rule set**.
2. Enter a name and add rules with **+ Add rule …**.
3. Under **Bound to**, tick the columns the rule set applies to.

If you clear a tick, the column is no longer bound. The rule set is kept. Open an existing rule set with **Edit** or from the **⋯** menu of a column it is bound to.

A change to a rule set applies to all columns it is bound to.

### Rule types

| Rule | Checks |
| --- | --- |
| **Required** | The cell must not be empty. |
| **Character types** | Only digits, only letters or both, plus individual other characters |
| **Forbidden characters** | Certain characters must not occur, optionally umlauts and ß too. |
| **Length** | Smallest and largest number of characters |
| **Value range** | A number between minimum and maximum |
| **Allowed values** | Only values from your list |
| **Unique** | Every value may occur only once in the column. |
| **Format** | IPv4 address, MAC address, host name or E.164 number |
| **Pattern** | The whole value must match a regular expression, for example `Gi1/0/\d{1,2}`. |

Only **Required** objects to empty cells. Spaces at the start or end of a cell are always reported, even without a rule.

### Warning or error

Every rule starts as a **Warning**. It points something out but does not stop you. If you set it to **Error**, it blocks the output until the data is right.

### Message and condition

Under **Message and condition** you replace the message with your own text. With **Check only if**, the rule applies only to matching rows. The notation is the same as for [/IF](#decisions-with-if), just without the `/IF`:

```text
%Mode% == "Access"
```

With this condition the VLAN, for example, is required for access ports only. A condition names a column. The rule set then only fits tables that have this column.

### Fixing problems

Affected cells are highlighted. **F8** jumps to the next problem. The list **Problems** gives the reason, and a click takes you to the cell. **Only rows with problems** in the status bar hides everything else.

### Collection and project

Your rule sets are kept in a collection in the browser and can be chosen in every project. Binding puts a copy into the project, so that the project file is complete for other people too. If the two versions differ, Rowdini never overwrites anything by itself. In the opened rule set you then decide between **Copy to the collection** and **Use the version of the collection**.

## Macro editor

Click a block on the left to edit its template. Variables, conditions and comments are coloured, errors are underlined. After `%` the editor suggests the columns, after `/` at the start of a line the commands. The **Preview** immediately shows the result for the selected table row.

![A template with a condition, next to it the preview](macro-editor.png)

| Notation | Meaning |
| --- | --- |
| `%Port%` | Value of the column “Port”. Upper and lower case matter. |
| `%Port[0,1]%` | Part of the value, see below |
| `%%` | A percent sign |
| `// Text` | Comment, does not appear in the output. It begins at the start of a line or after a space, so `http://` is not a comment. |
| `\//` | Two slashes that should appear in the output |
| `/IF`, `/ELSE`, `/FI` | [Decisions](#decisions-with-if) |

### Part of a value

The square brackets hold the first and the last position. Both are included. Counting starts at 0, `$` is the last position. Examples for the port `Gi1/0/24`:

| Notation | Result | Meaning |
| --- | --- | --- |
| `%Port[0,1]%` | `Gi` | the first two characters |
| `%Port[2,4]%` | `1/0` | the third to fifth character |
| `%Port[6,$]%` | `24` | everything from the seventh character on, here the port number |
| `%Port[$-3,$]%` | `0/24` | the last four characters |

## Decisions with /IF

With `/IF` you write text only if a condition is met. `/ELSE` starts the other case and may be left out. `/FI` ends the decision. Each of the three commands stands on a line of its own, which does not appear in the output.

<!-- example: Port=Gi1/0/1 Mode=Access VLAN=10 -->

```text
interface %Port%
/IF %Mode% == "Access"
 switchport mode access
 switchport access vlan %VLAN%
/ELSE
 switchport mode trunk
/FI
```

For the access port Gi1/0/1 in VLAN 10, the result is:

```text
interface Gi1/0/1
 switchport mode access
 switchport access vlan 10
```

### Comparisons

| Sign | Is met if |
| --- | --- |
| `==` | both texts are exactly the same |
| `!=` | they differ |
| `>` `<` | the left number is greater or less |
| `>=` `<=` | the left number is greater or equal, less or equal |

- Check for an empty cell with `%VLAN% == ""`, for a filled one with `%VLAN% != ""`.
- `==` and `!=` compare text, so `010` and `10` are different.
- Greater and less need numbers, for example `%VLAN% >= 100`, decimals with a point. Text there blocks the output, and Rowdini names the row. If one side is empty, the comparison is not met.
- Parts of a value work too: `/IF %Port[0,1]% == "Te"`.

### Several cases

For more than two cases, put another decision into the `/ELSE` branch. Every `/IF` needs its own `/FI`.

```mermaid
flowchart TD
  A{Port is unused?} -- yes --> B[Shut it down]
  A -- no --> C{Port is a trunk?}
  C -- yes --> D[Let all VLANs through]
  C -- no --> E[Assign one VLAN]
```

<!-- example: Port=Gi1/0/4 Mode=Trunk VLAN= -->

```text
interface %Port%
/IF %Mode% == "Unused"
 shutdown
/ELSE
    /IF %Mode% == "Trunk"
 switchport mode trunk
    /ELSE
 switchport mode access
 switchport access vlan %VLAN%
    /FI
/FI
```

For the trunk port Gi1/0/4, the result is:

```text
interface Gi1/0/4
 switchport mode trunk
```

You may indent the commands to make them easier to read. Indentation in the text, however, appears in the output.

### And, or

Join several comparisons with `AND` or `OR`, in capital letters:

<!-- example: Port=Gi1/0/2 Mode=Access VLAN=20 -->

```text
interface %Port%
/IF (%VLAN% == "10" OR %VLAN% == "20") AND %Mode% == "Access"
 spanning-tree portfast
/FI
```

For the access port Gi1/0/2 in VLAN 20, the result is:

```text
interface Gi1/0/2
 spanning-tree portfast
```

- If you use `AND` and `OR` together, parentheses are required. If they are missing, the editor underlines the line.
- Write every comparison in full: `%VLAN% == "10" OR %VLAN% == "20"`, not `%VLAN% == "10" OR "20"`.
- If a text contains the word `AND` or `OR` itself, put it in quotation marks.
- Rowdini checks from left to right and stops as soon as the result is certain.

## Snippets

A snippet is a template that you can reuse in every project. Rowdini stores snippets in the browser, independent of the project.

- **Save:** choose **Save as snippet …** from the menu **⋯** of a block, or click **Save current block** in the **Snippets** window. A snippet of the same name is replaced.
- **Insert:** open **File ▾ → Snippets …** and click **Insert**. The title of the window names the output file that receives the block. To choose the target yourself, use **Insert snippet …** in the menu of the output file.

What you insert is a copy. If you change it, the snippet stays as it is, and vice versa. In a file that is not split, a series field becomes a repeated block. If a snippet uses a column that your table does not have, the editor shows this as an error.

## Generating output

Click **Generate output** or press **Ctrl+Enter**.

- Errors in the table, rules or templates block the output. **Show problems** takes you to the list.
- If there are warnings, you decide with **Generate anyway**.
- Otherwise you see the finished files and can copy or save them, several at once with **Save all as ZIP**. Chrome and Edge also offer **Save to folder …**.

## Import and export

| Content | Import | Export | File |
| --- | --- | --- | --- |
| Project | **File ▾ → Open project …** | **File ▾ → Save project** | `.rowdini.json` |
| Project without rows | like a project | **File ▾ → Save without table data** | `.rowdini.json` |
| Table | **File ▾ → Import table …** | **File ▾ → Export table as CSV** | `.csv`, `.txt`, `.tsv` |
| Snippets | **Snippets** window, **Import …** | **Export** in the same window | `.rowdini-snippets.json` |
| Rule sets | **Rule sets** window, **Import …** | **Export** in the same window, all of them or a single one from the opened rule set | `.rowdini-rules.json` |

Without table data, a project makes a good template for others, because it contains no personal data from the table.

When you import snippets and rule sets, an entry replaces the existing one of the same name. For rule sets this includes the copy in the open project.

> [!TIP]
> Collections belong to this browser. Export them as a backup or to share them with your team. If you clear the browser data, they are gone.

### Importing a table

![Import with preview](import.png)

Choose a file or paste text. You can also simply drag a CSV or text file into the window, and the import opens by itself. Project files open the same way. Rowdini detects separator and encoding, and the preview shows the result. Save Excel files as CSV first, or copy the range straight into the table.

Rowdini matches columns by their **name**. If a new table arrives with the same headings, rules and templates stay in place.

| Situation | Result |
| --- | --- |
| **Replace existing rows** is ticked | Afterwards the table consists only of the imported columns and rows. |
| **Replace existing rows** is not ticked | New rows are added at the bottom, new columns on the right. |
| The table has no rows | All existing columns stay, even those missing from the import. Only the unused column of a new project is replaced. |

To read in corrected data, first choose **File ▾ → Delete all table rows** and then import. That way no column is lost together with its rules. This is also the right way for files without headings: Rowdini then matches their columns by position.

## Using it without internet access

Rowdini is a single HTML file and needs neither a server nor an installation. Right-click [this link](https://apramhaas.github.io/Rowdini/index.html) and save its target as a file. Copy it to the other computer and open it in the browser there. To update, replace the file.

Only this help needs an internet connection. **File ▾ → About Rowdini …** shows the version, the author, the license and the addresses of the GitHub repository and the help, even offline.

## Keyboard shortcuts

| Key | Effect |
| --- | --- |
| Ctrl+S | Save project |
| Ctrl+O | Open project |
| Ctrl+Enter | Generate output |
| Ctrl+Z, Ctrl+Y | Undo, redo |
| Ctrl+F | Find in the table |
| Ctrl+H | Replace in the table |
| F2 | Edit the selected cell |
| F8 | Next problem |

On a Mac, use the Command key instead of Ctrl.

Is something missing or wrong? Open an [issue on GitHub](https://github.com/apramhaas/Rowdini/issues).

## More ideas

The switches are only one example. Rowdini fits wherever a list has to become many texts of the same structure. Three suggestions:

**DHCP and DNS from a device list.** You keep a table with host name, MAC and IP address. In one go it becomes the reservations for the DHCP server and the matching DNS records. Typing errors in addresses and IPs assigned twice show up before they cause trouble in the network.

```text
host %Hostname% { hardware ethernet %MAC%; fixed-address %IP%; }
```

**User accounts with PowerShell.** The HR department sends a list of new colleagues. Rowdini turns it into a script that creates all accounts and assigns the right groups for each department, as a separate file per site if you like.

```text
New-ADUser -Name "%FirstName% %LastName%" -SamAccountName "%Login%" -Department "%Department%"
```

**Subscribers of a phone system.** A table with number, name, phone and class of service (COS) is enough to create all subscribers in one go. Each of them is assigned a phone and permissions. Only those with a pickup group in the table are added to one. The commands here are pseudocode, replace them with those of your system.

```text
ADD USER number="%Number%" name="%Name%"
ASSIGN PHONE number="%Number%" mac="%MAC%"
ASSIGN COS number="%Number%" cos="%COS%"
/IF %PickupGroup% != ""
ADD PICKUP number="%Number%" group="%PickupGroup%"
/FI
```

And which list do you keep that you turn into commands, configurations or texts by hand, again and again?
