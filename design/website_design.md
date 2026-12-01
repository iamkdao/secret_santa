## USERS
1. Can log in using the login page
    - no need for JWT, simple login is enough (hashing the password is enough)
    - user session don't expire
2. Can put in their wishlist
    - upper limit on the price
    - can upload images/links
3. Can spin the wheel once the wheel's open
4. Can post blogs/pictures on the feed page
    - posts are only visible to themselves until a set date, afterwards everyone can see all posts

## ADMIN
1. Can log in using the login page
2. Can add/delete users
3. Can add/delete posts
4. Controls when the posts are released to the public
    - Added control right on the feed page

## Database
Using Prisma
### Schema
- Users
    - name, dob, password, post_id (one-to-many), wishlist_id (foreign key), is_admin
- Wishlist
    - id, user_id (foreign key, one-to-one), items_id (foreign key, one-to-many), budget
- WishlistItems
    - id, wishlist_id (foreign key), name, link (optional), image (optional)
- Post
    - id, user_id (foreign key), post_image, post_content
