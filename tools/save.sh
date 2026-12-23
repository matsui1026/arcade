#!/bin/bash
# 進み具合とソースを wip/more-games へ送る
W=/tmp/claude-0/s/912099829389/scratchpad/wip; N=/tmp/claude-0/s/912099829389/scratchpad/new
mkdir -p $W/tools/src; cp $N/{build.py,reg.py,as.js,again.js,w.js,sheet.py,save.sh,_hud.js,sim.js} $W/tools/; [ -f $N/reg_more.py ] && cp $N/reg_more.py $W/tools/
for i in $1; do cp $N/$i.js $W/tools/src/; [ -f $N/$i.css ] && cp $N/$i.css $W/tools/src/; done
cd $W && git add -A && git commit -qm "Progress: $1

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Xz9wjSAzXikd62xtZFSfHH" && git push -q origin wip/more-games && echo saved
