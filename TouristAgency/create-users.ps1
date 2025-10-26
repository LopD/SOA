# User Registration Script with Profile Creation and Followers
# Configure these variables
$AUTH_SERVICE_URL = "http://localhost:3000"
$PROFILE_SERVICE_URL = "http://localhost:3001"
$FOLLOWER_SERVICE_URL = "http://localhost:3004"
$BLOG_SERVICE_URL = "http://localhost:3003"
$REGISTER_ENDPOINT = "$AUTH_SERVICE_URL/register"
$LOGIN_ENDPOINT = "$AUTH_SERVICE_URL/login"
$PROFILE_ENDPOINT = "$PROFILE_SERVICE_URL/profile"
$FOLLOW_ENDPOINT = "$FOLLOWER_SERVICE_URL/api/follow"
$BLOG_CREATE_ENDPOINT = "$BLOG_SERVICE_URL/api/blogs-create/"

# Configure how many users of each type to create
$NUM_GUIDES = 5
$NUM_ADMINS = 3
$NUM_TOURISTS = 10

# Store created users for later follower assignment
$createdUsers = @{
    guides = @()
    admins = @()
    tourists = @()
}

# Function to register a user
function Register-User {
    param(
        [string]$username,
        [string]$email,
        [string]$password,
        [string]$role
    )
    
    $body = @{
        username = $username
        email = $email
        password = $password
        role = $role
    } | ConvertTo-Json

    try {
        $response = Invoke-RestMethod -Uri $REGISTER_ENDPOINT -Method Post -Body $body -ContentType "application/json"
        Write-Host "  [AUTH] Created $role : $username (ID: $($response.user.id))" -ForegroundColor Green
        return $response
    }
    catch {
        Write-Host "  [AUTH] Failed to create $username : $($_.Exception.Message)" -ForegroundColor Red
        return $null
    }
}

# Function to create user profile
function Create-UserProfile {
    param(
        [string]$token,
        [string]$username
    )
    
    $headers = @{
        "Authorization" = "Bearer $token"
        "Content-Type" = "application/json"
    }
    
    $body = @{
        first_name = $username
        last_name = $username
        biography = $username
        motto = $username
    } | ConvertTo-Json

    try {
        $response = Invoke-RestMethod -Uri $PROFILE_ENDPOINT -Method Post -Headers $headers -Body $body -ContentType "application/json"
        Write-Host "  [PROFILE] Created profile for $username" -ForegroundColor Cyan
        return $true
    }
    catch {
        Write-Host "  [PROFILE] Failed to create profile for $username : $($_.Exception.Message)" -ForegroundColor Yellow
        return $false
    }
}

# Function to login and get token
function Login-User {
    param(
        [string]$username,
        [string]$password
    )
    
    $body = @{
        username = $username
        password = $password
    } | ConvertTo-Json

    try {
        $response = Invoke-RestMethod -Uri $LOGIN_ENDPOINT -Method Post -Body $body -ContentType "application/json"
        return $response.token
    }
    catch {
        Write-Host "  [LOGIN] Failed to login $username : $($_.Exception.Message)" -ForegroundColor Red
        return $null
    }
}

# Function to follow a user
function Follow-User {
    param(
        [string]$followerToken,
        [int]$targetUserId,
        [string]$followerName
    )
    
    $headers = @{
        "Authorization" = "Bearer $followerToken"
        "Content-Type" = "application/json"
    }
    
    $body = @{
        userId = $targetUserId
    } | ConvertTo-Json

    try {
        $response = Invoke-RestMethod -Uri $FOLLOW_ENDPOINT -Method Post -Headers $headers -Body $body -ContentType "application/json"
        Write-Host "  [FOLLOW] $followerName followed user ID $targetUserId" -ForegroundColor Magenta
        return $true
    }
    catch {
        Write-Host "  [FOLLOW] Failed: $followerName -> user ID $targetUserId : $($_.Exception.Message)" -ForegroundColor Yellow
        return $false
    }
}

# Function to create a blog post
function Create-Blog {
    param(
        [string]$token,
        [string]$username,
        [string]$title,
        [string]$description
    )
    
    $headers = @{
        "Authorization" = "Bearer $token"
        "Content-Type" = "application/json"
    }
    
    $body = @{
        title = $title
        description = $description
    } | ConvertTo-Json

    try {
        $response = Invoke-RestMethod -Uri $BLOG_CREATE_ENDPOINT -Method Post -Headers $headers -Body $body -ContentType "application/json"
        Write-Host "  [BLOG] Created blog for $username : '$title'" -ForegroundColor DarkCyan
        return $true
    }
    catch {
        Write-Host "  [BLOG] Failed to create blog for $username : $($_.Exception.Message)" -ForegroundColor Yellow
        return $false
    }
}

# Function to set followers for a tourist
function Set-TouristFollowers {
    param(
        [string]$touristUsername,
        [string]$password,
        [array]$targetUserIds
    )
    
    Write-Host "Setting followers for: $touristUsername" -ForegroundColor White
    
    # Login to get the tourist's token
    $token = Login-User -username $touristUsername -password $password
    
    if ($token) {
        foreach ($targetId in $targetUserIds) {
            Follow-User -followerToken $token -targetUserId $targetId -followerName $touristUsername
            Start-Sleep -Milliseconds 100
        }
    } else {
        Write-Host "  [ERROR] Could not login $touristUsername to set followers" -ForegroundColor Red
    }
    
    Write-Host ""
}

# Function to create blogs for a user
function Create-UserBlogs {
    param(
        [string]$username,
        [string]$password,
        [string]$role
    )
    
    # Determine how many blogs to create (random between 0 and 5)
    $numBlogs = Get-Random -Minimum 0 -Maximum 3
    
    if ($numBlogs -eq 0) {
        Write-Host "Skipping blogs for: $username (0 blogs)" -ForegroundColor Gray
        return
    }
    
    Write-Host "Creating $numBlogs blogs for: $username" -ForegroundColor White
    
    # Login to get the user's token
    $token = Login-User -username $username -password $password
    
    if ($token) {
        for ($i = 1; $i -le $numBlogs; $i++) {
            $title = "$username Blog Post $i"
            $description = "This is blog post number $i by $username. Lorem ipsum dolor sit amet, consectetur adipiscing elit."
            
            Create-Blog -token $token -username $username -title $title -description $description
            Start-Sleep -Milliseconds 100
        }
    } else {
        Write-Host "  [ERROR] Could not login $username to create blogs" -ForegroundColor Red
    }
    
    Write-Host ""
}

# Function to register user and create profile
function Register-UserWithProfile {
    param(
        [string]$username,
        [string]$email,
        [string]$password,
        [string]$role
    )
    
    Write-Host "Processing: $username" -ForegroundColor White
    
    # Register the user
    $registerResponse = Register-User -username $username -email $email -password $password -role $role
    
    if ($registerResponse -ne $null -and $registerResponse.token) {
        # Create the profile with the token
        Create-UserProfile -token $registerResponse.token -username $username
        
        # Store user info for later
        $userInfo = @{
            id = $registerResponse.user.id
            username = $username
            password = $password
            role = $role
        }
        
        Write-Host ""
        return $userInfo
    } else {
        Write-Host "  [WARNING] Registration failed or no token received for $username" -ForegroundColor Yellow
        Write-Host ""
        return $null
    }
}

# Create guides
Write-Host ""
Write-Host "=== Creating Guides ===" -ForegroundColor Cyan
Write-Host ""
for ($i = 1; $i -le $NUM_GUIDES; $i++) {
    $user = Register-UserWithProfile -username "MyGuide$i" -email "myguide$i@gmail.com" -password "password123" -role "guide"
    if ($user -ne $null) {
        $createdUsers.guides += $user
    }
    Start-Sleep -Milliseconds 200
}

# Create administrators
Write-Host "=== Creating Administrators ===" -ForegroundColor Cyan
Write-Host ""
for ($i = 1; $i -le $NUM_ADMINS; $i++) {
    $user = Register-UserWithProfile -username "MyAdmin$i" -email "myadmin$i@gmail.com" -password "password123" -role "administrator"
    if ($user -ne $null) {
        $createdUsers.admins += $user
    }
    Start-Sleep -Milliseconds 200
}

# Create tourists
Write-Host "=== Creating Tourists ===" -ForegroundColor Cyan
Write-Host ""
for ($i = 1; $i -le $NUM_TOURISTS; $i++) {
    $user = Register-UserWithProfile -username "MyTourist$i" -email "mytourist$i@gmail.com" -password "password123" -role "tourist"
    if ($user -ne $null) {
        $createdUsers.tourists += $user
    }
    Start-Sleep -Milliseconds 200
}

# Set up followers
Write-Host "=== Setting Up Followers ===" -ForegroundColor Cyan
Write-Host ""

# Debug: Show what was created
Write-Host "Debug Info:" -ForegroundColor Gray
Write-Host "  Guides created: $($createdUsers.guides.Count)" -ForegroundColor Gray
Write-Host "  Admins created: $($createdUsers.admins.Count)" -ForegroundColor Gray
Write-Host "  Tourists created: $($createdUsers.tourists.Count)" -ForegroundColor Gray
Write-Host ""

# Get all possible users to follow (guides and admins)
$allFollowableUsers = @()
$allFollowableUsers += $createdUsers.guides
$allFollowableUsers += $createdUsers.admins

if ($allFollowableUsers.Count -eq 0) {
    Write-Host "[WARNING] No guides or admins were created successfully. Skipping follower setup." -ForegroundColor Yellow
} elseif ($createdUsers.tourists.Count -eq 0) {
    Write-Host "[WARNING] No tourists were created successfully. Skipping follower setup." -ForegroundColor Yellow
} else {
    $followableIds = @()
    foreach ($user in $allFollowableUsers) {
        if ($user -ne $null -and $user.id -ne $null) {
            $followableIds += $user.id
        }
    }
    
    Write-Host "Available users to follow: $($followableIds.Count)" -ForegroundColor Gray
    
    if ($followableIds.Count -eq 0) {
        Write-Host "[WARNING] No valid user IDs found. Skipping follower setup." -ForegroundColor Yellow
    } else {
        Write-Host "User IDs: $($followableIds -join ', ')" -ForegroundColor Gray
        Write-Host ""
        
        # Special case: All guides follow each other
        if ($createdUsers.guides.Count -gt 1) {
            Write-Host "=== Setting Up Guide Mutual Follows ===" -ForegroundColor Cyan
            Write-Host ""
            
            foreach ($guide in $createdUsers.guides) {
                # Get all guide IDs except this guide's own ID
                $otherGuideIds = $createdUsers.guides | Where-Object { $_.id -ne $guide.id } | ForEach-Object { $_.id }
                
                if ($otherGuideIds.Count -gt 0) {
                    Set-TouristFollowers -touristUsername $guide.username -password $guide.password -targetUserIds $otherGuideIds
                    Start-Sleep -Milliseconds 300
                }
            }
            
            Write-Host ""
        }
        
        # Have each tourist follow some users
        $touristIndex = 0
        foreach ($tourist in $createdUsers.tourists) {
            $touristIndex++
            
            # Special case: First tourist follows all guides except one
            if ($touristIndex -eq 1 -and $createdUsers.guides.Count -gt 1) {
                Write-Host "=== Special Case: First Tourist ===" -ForegroundColor Cyan
                # Get all guide IDs
                $allGuideIds = $createdUsers.guides | ForEach-Object { $_.id }
                # Remove one random guide
                $guideToExclude = $allGuideIds | Get-Random
                $guidesToFollow = $allGuideIds | Where-Object { $_ -ne $guideToExclude }
                
                Write-Host "First tourist will follow $($guidesToFollow.Count) out of $($allGuideIds.Count) guides (excluding ID: $guideToExclude)" -ForegroundColor Gray
                
                Set-TouristFollowers -touristUsername $tourist.username -password $tourist.password -targetUserIds $guidesToFollow
            } else {
                # Regular case: random follows
                # Determine how many users this tourist should follow (random between 1 and 5, or all if less than 5 available)
                $maxFollows = [Math]::Min(5, $followableIds.Count)
                $numToFollow = Get-Random -Minimum 1 -Maximum ($maxFollows + 1)
                
                # Randomly select users to follow
                if ($followableIds.Count -eq 1) {
                    $usersToFollow = @($followableIds[0])
                } elseif ($numToFollow -ge $followableIds.Count) {
                    $usersToFollow = $followableIds
                } else {
                    $usersToFollow = $followableIds | Get-Random -Count $numToFollow
                }
                
                # Set the followers
                Set-TouristFollowers -touristUsername $tourist.username -password $tourist.password -targetUserIds $usersToFollow
            }
            
            Start-Sleep -Milliseconds 300
        }
    }
}

# Create blogs for all users
Write-Host "=== Creating Blogs ===" -ForegroundColor Cyan
Write-Host ""

# Create blogs for guides
foreach ($guide in $createdUsers.guides) {
    Create-UserBlogs -username $guide.username -password $guide.password -role $guide.role
    Start-Sleep -Milliseconds 200
}

# Create blogs for admins
foreach ($admin in $createdUsers.admins) {
    Create-UserBlogs -username $admin.username -password $admin.password -role $admin.role
    Start-Sleep -Milliseconds 200
}

# Create blogs for tourists
foreach ($tourist in $createdUsers.tourists) {
    Create-UserBlogs -username $tourist.username -password $tourist.password -role $tourist.role
    Start-Sleep -Milliseconds 200
}

Write-Host ""
Write-Host "=== Setup Complete ===" -ForegroundColor Green
Write-Host "Created:" -ForegroundColor White
Write-Host "  - $($createdUsers.guides.Count) Guides" -ForegroundColor Green
Write-Host "  - $($createdUsers.admins.Count) Administrators" -ForegroundColor Green
Write-Host "  - $($createdUsers.tourists.Count) Tourists" -ForegroundColor Green