import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export function UserAvatar({
  name,
  image,
  size = "default",
}: {
  name: string;
  image: string | null;
  size?: "default" | "lg";
}) {
  return (
    <Avatar size={size}>
      {image && <AvatarImage src={image} alt='' />}
      <AvatarFallback>{name.slice(0, 2).toUpperCase()}</AvatarFallback>
    </Avatar>
  );
}
