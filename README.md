# MetaCrypt Online IDE

## Overview

MetaCrypt Online IDE is a web-based platform for visual cryptographic algorithm prototyping and code generation. The system integrates a Vue 3 and Blockly frontend with a Flask backend for user authentication and project persistence. The platform is distributed with a Docker Compose deployment workflow so that the complete environment can be reproduced without requiring reviewers to install or configure MySQL, Redis, Python, or Node.js manually.

This repository is prepared as a reproducible software artifact suitable for journal evaluation scenarios such as SoftwareX. In a clean environment, a reviewer can launch the full stack, log in with a pre-seeded account, import the bundled SHA-256 example, and verify the graphical modeling and multi-language code generation workflow.

## Main Features

- Visual block-based cryptographic algorithm design with Blockly
- Code generation for Python, JavaScript, and MCL
- Browser-based project editing and persistence
- Dockerized full-stack deployment for reproducible evaluation
- Bundled example project for rapid validation

## Repository Structure

- `RuoYi-Vue3/`: frontend application, Blockly editor, UI assets, and code generators
- `ruoyi-vue-flask-master/`: Flask backend, authentication, project persistence, and SQL initialization scripts
- `docker/`: Dockerfiles and `docker-compose.yml` for one-command deployment
- `examples/`: bundled example projects for review and validation
- `consistency-tests/`: SHA-256 cross-language consistency tests based on official short- and long-message test vectors

## Reproducible Deployment for Reviewers

Compatibility note for `v1.1.3`:

- This release keeps the artifact logic unchanged while improving startup robustness across different Docker Desktop / Compose environments. The startup scripts use a two-step build-then-launch approach that avoids a known build-session interaction on some recent Compose versions.
- On the **first launch** from a clean download, MySQL needs 30-60 seconds to initialise its data directory. During this window the backend may return 502 errors for API calls that require a database connection. The frontend login page (`GET /`) will still load; wait until MySQL becomes ready and then refresh the page.

### Software Requirement

- [Docker](https://www.docker.com/) with Docker Compose support

### Startup Procedure

Run the following commands from the repository root:

```bash
cd docker
./start.bat
```

Practical notes:

- The first build on a new machine may require several minutes because Docker must download the base images and build the frontend and backend images.
- Subsequent rebuilds are usually much faster because Docker can reuse previously downloaded layers and cached dependencies.
- During startup, MySQL initializes the required schema automatically from `ruoyi-vue-flask-master/sql/`.
- On first launch, MySQL may take 30-60 seconds to become ready; if API calls return 502 during this window, wait and refresh the page.
- `start.bat` and `start.ps1` use a two-step build-and-launch approach compatible with current Docker Desktop environments on Windows.

### Access URL

After the containers are up, open:

`http://localhost:8888`

### Reviewer Account

The Docker initialization process creates a default reviewer account automatically:

- Username: `testuser`
- Password: `password123`

### Minimal Validation Workflow

To reproduce the principal workflow presented by the artifact:

1. Log in with the reviewer account.
2. Open the Blockly editor.
3. Click `Import Project`.
4. Import `examples/SHA256_Project_Example.xml`.
5. Confirm that the Blockly workspace is rendered correctly.
6. Switch the generator output and confirm that Python, JavaScript, and MCL code are produced successfully.

This review workflow has been tested from a clean Docker state and reproduced successfully on the maintained project version.

For optional algorithm-level verification, the repository also includes a dedicated SHA-256 consistency suite under `consistency-tests/`.
The short- and long-message test vectors used by that suite were downloaded from the NIST Cryptographic Algorithm Validation Program secure hashing page:
`https://csrc.nist.gov/projects/cryptographic-algorithm-validation-program/secure-hashing`
See `consistency-tests/README.md` for the detailed test procedure and current validation result.

## Service Endpoints

- Frontend: `8888`
- Backend API: `9001`
- MySQL: `3307`
- Redis: `6379`

## Stopping the Environment

To stop the running services:

```bash
cd docker
docker-compose down
```

This command removes the containers but keeps the persistent data directories:

- `mysql-data/`
- `redis-data/`

## Clean Reproduction from Scratch

To simulate a first-time reviewer deployment from a fully clean local state:

1. Stop the services:

```bash
cd docker
docker-compose down
```

1. If repository-level persistent directories from a previous run exist, remove:

- `mysql-data/`
- `redis-data/`

1. Optionally remove the locally built images `docker-frontend` and `docker-backend`.
2. Start again with:

```bash
cd docker
./start.bat
```

Browser note:

- The frontend stores the last opened project identifier in browser local storage.
- For a strictly clean reviewer-style validation, use a private browser window or clear the site data for `localhost:8888`.

## Optional Local Development

The Docker workflow above is the recommended path for reviewers. The following information is provided only for developers who may wish to run the components manually.

### Backend

```bash
cd ruoyi-vue-flask-master
pip install -r bin/requirements.txt
python owl_admin/app.py
```

The backend additionally requires a MySQL database initialized from the SQL scripts under `ruoyi-vue-flask-master/sql/`.

### Frontend

```bash
cd RuoYi-Vue3
npm install
npm run dev
```

## License Statement

The overall repository is released under the GNU Affero General Public License v3.0 or later (`AGPL-3.0-or-later`).

This license choice is appropriate for a network-facing web application because:

- it is a recognized open-source license
- it applies strong copyleft conditions
- it extends source-sharing obligations to modified versions deployed as network services

In practical terms, users may study, use, modify, and redistribute the software under the AGPL. If they redistribute a modified version or deploy a modified network service based on the covered work, they must provide the corresponding source code under the same license terms.

## Copyright and Attribution

Copyright for the overall MetaCrypt Online IDE release is attributed to:

- Zhang Lei
- Luo Tianyu
- Ding Tianyu
- Xiao Chaoen
- Wang Jianxin

See the following files for the formal licensing and attribution records:

- `LICENSE`
- `NOTICE`
- `COPYRIGHT`
- `THIRD_PARTY_LICENSES.md`

## Third-Party Components

This repository includes or adapts components derived from upstream projects whose original notices are preserved, including:

- `RuoYi-Vue3/`, which retains an upstream MIT license notice
- `ruoyi-vue-flask-master/`, which retains an MIT license notice

When redistributing this repository or derivative versions of it, keep both:

- the root `AGPL-3.0-or-later` license for the combined project release
- the original upstream copyright and license notices preserved in the corresponding subdirectories
