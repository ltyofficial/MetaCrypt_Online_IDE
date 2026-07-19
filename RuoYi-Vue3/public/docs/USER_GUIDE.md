# MetaCrypto Online — User Guide

## Platform Overview

After logging in, the project list page provides three main sections:

- **Create New Project** — start a new blank workspace.
- **Docs** — documentation and release notes.
- **My Projects** — all saved projects under your account, each with **Open**, **Rename**, and **Delete** actions. Projects are stored in the cloud and accessible from any device.

Open a project to enter the workspace. The workspace has three zones: **Toolbox** (left) / **Canvas** (center) / **Code panel** (right). Drag blocks from the toolbox to the canvas, connect them to build algorithms, and configure block parameters via the properties panel. The code panel shows the generated Python or JavaScript source in real time — switch views with the language selector. Click **Run Code** to execute in the browser sandbox. Click **Export Code** to download the generated source as a standalone file.

A bundled SHA-256 demo project is available — import it from the project list page to explore a complete example.

## Toolbox Reference

Custom crypto blocks in each category are translated by the platform's code generation engine into Python and JavaScript source. The generated code has zero external library dependencies.

| Category                           | Purpose                                                                                                                                                                                                                                                                                            |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Control Flow**                   | Conditionals, counted loops, iteration blocks, and assignment — used to structure round-function iteration, branching, and algorithm workflow.                                                                                                                                                     |
| **Basic Variables**                | Dynamic variable creation, reading, and writing. Variables carry algorithmic state such as round counters, working registers, and intermediate buffers.                                                                                                                                            |
| **Basic Math**                     | Arithmetic, modulo, rounding, and numeric property checks. General-purpose computation within algorithmic logic.                                                                                                                                                                                   |
| **Array Space**                    | List creation, indexing, slicing, and a custom block for partitioning input data into fixed-width blocks — used for message block partitioning in hash preprocessing.                                                                                                                              |
| **Message Processing Space**       | Text and hex string input, hex concatenation (including multi-input variable-length concatenation), bit-length calculation, and integer-to-hex / hex-to-integer conversion. Used for protocol field assembly, message encoding, and bridging hash outputs to big-integer inputs.                   |
| **Logic Operations Units**         | Bitwise AND, OR, XOR, NOT; circular and logical shifts; 32-bit rotate; and compound logic expressions. Core operators for round functions, message schedules, and hash compression.                                                                                                                |
| **Nonlinear Operation Units**      | Configurable S-box blocks — supporting arbitrary one- and two-dimensional arrays with adjustable row/column counts and CSV-based table import — together with general-purpose S-box substitution blocks for nonlinear transformations in cryptographic algorithms.                                 |
| **Hash & Padding Units**           | Message padding blocks for SHA-256 and SM3, compression function blocks, word-to-hex output conversion, block-group counting, and protocol-specific digest construction blocks. Support hash algorithm construction and pre-processing for digital signature workflows.                            |
| **Number Theory & Key Derivation** | Modular inverse, modular normalization, hash-to-integer mapping, and random scalar generation. Bridge hash-domain outputs to group-order-domain inputs for public-key operations.                                                                                                                  |
| **Elliptic Curve Operations**      | Curve parameter loading, point construction and coordinate extraction, point-on-curve and infinity checks, point addition/doubling, scalar multiplication, ECDH key exchange, and SM2 signature generation/verification. Support both curve-arithmetic-level modeling and protocol-level assembly. |
| **Function Encapsulation**         | Standard procedure blocks — define functions (with or without return values) and call them. Enable modular organization of round functions, subroutines, and reusable algorithm components.                                                                                                        |

## Building an Algorithm

1. Create a new project or import an existing one from the project list page.
2. Drag blocks from the toolbox to the canvas. Connect them by snapping blocks together — blocks fit like puzzle pieces.
3. Configure parameters (shift amounts, constant values, loop counts, S-box tables, etc.) via the properties panel.
4. The code panel updates in real time. Switch between Python and JavaScript views with the language selector.
5. Click **Run Code** to execute. Results appear in the **Run Result** panel.
6. Click **Export Code** to save the generated source as a standalone `.py` or `.js` file.

