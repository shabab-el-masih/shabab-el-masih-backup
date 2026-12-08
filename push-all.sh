#!/bin/bash
# ينشر على الموقع الأساسي والنسخة الاحتياطية مع بعض
set -e
cd "$(dirname "$0")"
CRED="store --file=/tmp/gc"
echo "== origin"; git -c credential.helper="$CRED" push "https://github.com/shababelmasih/shababelmasih.github.io" HEAD:main
echo "== backup"; git -c credential.helper="$CRED" push "https://github.com/shabab-el-masih/shabab-el-masih-backup" HEAD:main
echo "== done"
