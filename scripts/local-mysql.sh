#!/bin/sh
# Pahar Safar's own MySQL server without Docker: Homebrew's mysqld, on 127.0.0.1:3308,
# with its data in ~/.pahar-safar/mysql (outside the repo). Other MySQL servers on this
# machine (port 3306) are left alone.
#   sh scripts/local-mysql.sh start | stop | status
set -e
DIR="${PAHAR_MYSQL_DIR:-$HOME/.pahar-safar}"
DATA="$DIR/mysql"
PORT=3308
MYSQLD="$(brew --prefix mysql)/bin/mysqld"
MYSQLADMIN="$(brew --prefix mysql)/bin/mysqladmin"
SOCK="$DIR/mysql.sock"
ping() { "$MYSQLADMIN" --socket="$SOCK" -uroot ping >/dev/null 2>&1; }

case "$1" in
  start)
    if ping; then echo "Pahar Safar MySQL is already running on port $PORT."; exit 0; fi
    if [ ! -d "$DATA" ]; then
      mkdir -p "$DIR"
      "$MYSQLD" --initialize-insecure --datadir="$DATA"
    fi
    "$MYSQLD" --daemonize --datadir="$DATA" --port="$PORT" --bind-address=127.0.0.1 \
      --socket="$SOCK" --mysqlx=OFF --pid-file="$DIR/mysql.pid" --log-error="$DIR/mysql.err" >/dev/null
    i=0; until ping; do i=$((i + 1)); [ "$i" -gt 30 ] && { echo "MySQL did not start; see $DIR/mysql.err"; exit 1; }; sleep 1; done
    # The project's database and user, the same as the old Docker setup.
    mysql --socket="$SOCK" -uroot -e "CREATE DATABASE IF NOT EXISTS pahar_safar;
      CREATE USER IF NOT EXISTS 'pahar'@'127.0.0.1' IDENTIFIED BY 'pahar_dev';
      CREATE USER IF NOT EXISTS 'pahar'@'localhost' IDENTIFIED BY 'pahar_dev';
      GRANT ALL ON pahar_safar.* TO 'pahar'@'127.0.0.1';
      GRANT ALL ON pahar_safar.* TO 'pahar'@'localhost';
      GRANT CREATE, ALTER, DROP, REFERENCES ON *.* TO 'pahar'@'127.0.0.1';"
    echo "Pahar Safar MySQL is running on 127.0.0.1:$PORT."
    ;;
  stop)
    if ping; then "$MYSQLADMIN" --socket="$SOCK" -uroot shutdown && echo "Stopped."; else echo "Not running."; fi
    ;;
  status)
    if ping; then echo "Running on 127.0.0.1:$PORT."; else echo "Not running."; fi
    ;;
  *)
    echo "Usage: sh scripts/local-mysql.sh start|stop|status"; exit 1
    ;;
esac
