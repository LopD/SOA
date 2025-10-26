-- Create databases RDBS's for auth, profile and blog services
CREATE DATABASE soa_auth;
CREATE DATABASE soa_profiles;
CREATE DATABASE soa_blog;





-- \c soa_profiles
-- DELETE FROM user_profiles WHERE 1=1;
-- \c soa_auth
-- DELETE FROM users WHERE 1=1;
-- \c soa_blog
-- DELETE FROM blog_blog WHERE 1=1;
-- DELETE FROM blog_blogimage WHERE 1=1;
-- DELETE FROM blog_comment WHERE 1=1;
-- DELETE FROM blog_like WHERE 1=1;

-- http://localhost:7474/browser/
-- MATCH (n)
-- DETACH DELETE n