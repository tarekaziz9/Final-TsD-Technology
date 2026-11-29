TsD TECHNOLOGY WEBSITE
======================

RUN IT
  1. Extract the zip (do not open files from inside the zip).
  2. Double-click index.html. Chrome or Edge recommended.
  If login does not carry over between pages, serve the folder with
  VS Code "Live Server" instead.

ADMIN
  Page     : admin.html
  Email    : tsdtarekofficial@gmail.com
  Password : 123456   (change it: Profile > Change Password)

TEST AN ORDER
  Buy Now > fill details > choose payment > enter 4 digits (TrxID optional)
  > Confirm Order. Then check admin.html > Orders.

CUSTOMIZE
  Logo         : assets/images/logo.svg
  Hero banner  : assets/images/hero-banner.svg   (800 x 640)
  Products     : assets/images/product-1.svg, -b, -c ...  (4:3)
  To use .png or .jpg, change the path in js/config.js "images" and in the
  HTML (search "CUSTOMIZE"), or in js/data.js for product images.
  Numbers      : js/config.js  (or Admin > Settings)
  Colors       : css/style.css, section 01
  Footer       : index.html, search "FOOTER SECTION"
  Policies     : policies.html

IMPORTANT BEFORE SELLING
  * Everything is saved in each visitor's own browser (localStorage).
    A customer's order does NOT reach your admin panel on another device.
    You receive it only through the WhatsApp message they send.
  * Admin changes affect only your browser. To publish them, use
    Admin > Settings > Download config.js / data.js, replace the files in
    js/, and upload again.
  * The admin login is not secure protection: the code and default
    password are readable by anyone who views the site files.
  * Google / Facebook buttons are simulations.
  * Sample prices and product text must be replaced with your real ones.
  For live sales, move accounts and orders to a server such as Firebase.
